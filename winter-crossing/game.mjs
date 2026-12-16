import {afterimage,atmosphere,resetField,frameField,contact,paintContact,announceArt,overlay,bossBar} from './field-direction.mjs';
import {lord,invoke,drawLord} from './court.mjs';
import {profiles,schools,training} from './schools.mjs';
import {words} from './chronicle.mjs';
import {driftGoal,driftLoot,guarded,landmark,floeRenderer,isDrift,makeFloes,marks,readRun,warden} from './floes.mjs?v=4';
import {credits,available,train,nextTier,beat,techniques,gates as artRanks,maxGrade,choices,syncArts,turnArt,focusCost} from './arts.mjs?v=3';
import {readWatch,plan,brief,watchOrders,watchGoal,nearbySeal,breakSeal,populate,completeWatch,sites,blessings,dial} from './watch.mjs?v=2';
import {herald,isFinalist,summon,lastStand,epilogue} from './finale.mjs?v=2';
import {assignment,readPatrol,patrolBrief,activeMode,groupOf,finishHunt,huntObjective} from './patrols.mjs?v=2';
import {steps,readRelay,target as relayTarget,objective,journal,canSignal,camps,gates,cleared,activeCamps,campAt,sameCamp,clearedGroup,sideOrders} from './orders.mjs?v=6';
import {createSoundscape} from './audio.mjs?v=10';
import {clamp,loadImage,terrainRenderer,world} from './terrain.mjs?v=9';
import {heroFile,heroFileLimit,restoreHeroFile,armorChoices,cleanName,createSaveBook,portraits,readArmor,readCheckpoint} from './saves.mjs?v=20';
import {createInvite,createLinkedCoop,roomFromLink} from './invites.mjs?v=7';
import {castTiming,crossbowBash,crossesContact,inArc,resolveGuard} from './combat.mjs?v=8';
import {characterGrade,fieldValues,grades,itemName,kitInventory,powerNames,protection,readStats,startingKits,statDescriptions,statNames,upgradeCost,weapons as kit} from './progression.mjs?v=12';
import {claimDrop,encodeEnemies,liveEnemy,prepareEncounters,presentEnemy,readEnemy,rollLoot} from './encounters.mjs?v=12';
import {zones} from './zones.mjs?v=11';
import {activeStatuses,statusTime,learnRanks,powerTierCost,cyclePower} from './field-magic.mjs?v=10';
import {createIceDrift} from './ice-drift.mjs?v=1';

const $ = id => document.getElementById(id);
const sound = createSoundscape();
const canvas = $('world'), ctx = canvas.getContext('2d',{alpha:false});
const poseLayer=document.createElement('canvas');
poseLayer.width=poseLayer.height=256;
const poseCtx=poseLayer.getContext('2d');
const settingsKey = 'ih-winter-crossing.settings.v1';
const trial=document.body.hasAttribute('data-wardrobe');
let wardrobe;
const disk=getStorage();
const book = createSaveBook(trial&&disk?{
  getItem:key=>disk.getItem('wardrobe.'+key),
  setItem:(key,data)=>disk.setItem('wardrobe.'+key,data)
}:disk);
const startPoint={x:448,y:378},relicSupply={x:493,y:418};
let zone=zones.watchfire;
const zoneTerrain=new Map();

const relicCharges=1,relicHealing=22;
const bombStrike={contact:.42,end:.94,recover:.35,fuse:.94};
const hexStrike = {prepare:.38,contact:.85,follow:1.10,end:1.48,reach:380};
const banditCut={prepare:.28,contact:.49,follow:.63,end:.89,reach:76,recover:.34};
const stalkerPounce={prepare:.39,contact:.63,follow:.79,end:1.05,reach:86,recover:.22};
const bossOf=e=>lord(e,player.watch?.night);
const attackOf=e=>bossOf(e)??(e.type==='cinder'?bombStrike:e.type==='hexer'?hexStrike:e.type==='bandit'?banditCut:stalkerPounce);
const exposed=e=>e.swing>=attackOf(e).contact+.04&&e.swing<attackOf(e).end;
const headings=[[0,1],[1,0],[0,-1],[-1,0]];
const inRestArea=(x,y)=>!!campAt(player,{x,y});
const camera = {x:0,y:0,w:0,h:0,zoom:1};
const actorLayers = [];
let attackHold=null,mouseGuard=false;
const keys = new Set(), stick = {id:null,x:0,y:0};
const player = {x:startPoint.x,y:startPoint.y,hp:100,stamina:100,focus:3,id:'',name:'',armor:readArmor(),face:'000',portrait:'neutral',rank:1,renown:0,weapon:'sword',spell:'shadow',zone:'watchfire',cacheClaims:[],western:false,southern:false,hexers:false,relay:0,powerRanks:{},powerTier:0,veilKind:'',rally:0,venom:0,venomTick:0,scavenged:false,fire:false,dx:1,dy:0,crouch:false,guard:false,moving:false,action:null,step:0,walk:0,vx:0,vy:0,hurt:0,block:0,recoilX:0,recoilY:0,veil:0,reveal:0};
let encounters=prepareEncounters(new Map(),1);
const story = [words.wake0,words.wake1,words.wake2];
const effects = [];
const shots=new Map();
const lanceReach=432;
let shotSequence=0,lanceArt,relicArt,boltArt,hexArt;
let bufferedAction=null;
let state = 'start', wake = 0, line = 0, last = performance.now(), now = 0, nextHud = 0;
let noticeUntil=0,drawTerrain,introAtlas,effectAtlas,viewport,glintArt;
const enemyArt={};
let assetsReady=false, storageOk=true, characterOrigin='new', appearanceDraft, portraitRevision=0;
let coop=null,coopStarted=false,nextPacket=0,nextWorldPacket=0,frameNumber=0,worldFrame=null;
let guestId=null,guestSolo=null,hostHead=null,hostInvite=null;
const party=new Map(),pendingWelcome=new Set();
const chatBubbles=new Map();
const chatLimit=140,chatHistoryLimit=60;
let chatSentAt=-Infinity;
let frameTime=0,frameCount=0,guardPointer=null,sprintPointer=null,hitPause=0;

function getStorage(){
  try{return window.localStorage;}
  catch{return null;}
}

function read(key) {
  try { return JSON.parse(localStorage.getItem(key)); }
  catch { return null; }
}
function write(key,payload) {
  try { localStorage.setItem(key,JSON.stringify(payload)); return true; }
  catch { return false; }
}
const initial = read(settingsKey);
const settings = {
  quality:initial?.quality === 'low' ? 'low' : 'auto',
  music:Number.isFinite(initial?.music) ? clamp(initial.music,0,1) : .65,
  sound:Number.isFinite(initial?.sound) ? clamp(initial.sound,0,1) : .75,
  voice:Number.isFinite(initial?.voice)?clamp(initial.voice,0,1):.85,
  fps:initial?.fps===true
};
function saveOptions() { write(settingsKey,settings); }
function restSave(overrides) {
  const saved = Object.fromEntries(['id','name','armor','portrait','face','fire','rank','renown','weapon','gear','spell','scavenged','inventory','relic','kit','stats','economy','powerRanks','powerTier','slots','lessons','run','zone','cacheClaims','western','southern','hexers','relay','checkpoint','patrol','watch'].map(k=>[k,player[k]]));
  const wasSaving=storageOk;
  storageOk=book.save(Object.assign(saved,{schools:1},overrides,guestSolo));
  if(wasSaving&&!storageOk)notify('Progress could not be saved. Check browser storage.',5);
  updateTitle();
  return storageOk;
}
function updateTitle() {
  const available=book.all();
  $('press-start').disabled=!assetsReady;
  for(const id of ['begin','host','join']) $(id).disabled=!assetsReady;
  $('resume').disabled=!assetsReady||!available.length;
  $('load').disabled=!assetsReady;
}
$('import-hero').onclick=()=>$('hero-file').click();
$('hero-file').onchange=async event=>{
  const file=event.target.files[0];event.target.value='';
  if(!file)return;
  try{
    if(file.size>heroFileLimit)throw Error('This file is too large.');
    const text=await file.text();
    if(!$('saves').open)return;
    const hero=restoreHeroFile(text,trial,book);
    updateTitle();openSaves();
    $('save-note').textContent='Imported '+hero.name+' into a new slot.';
  }catch(error){$('save-note').textContent=error.message;}
};
function openSaves() {
  $('save-note').textContent='Export a hero for another browser or device. Importing creates a new slot.';
  const list=$('save-list');
  list.replaceChildren();
  for(const entry of book.all()){
    const button=document.createElement('button');
    const name=document.createElement('span'), progress=document.createElement('small');
    name.textContent=entry.name;
    const where=camps[entry.checkpoint].name;
    progress.textContent='Rank '+entry.rank+' · '+where+(entry.updatedAt?' · '+new Date(entry.updatedAt).toLocaleDateString():'');
    button.append(name,progress);
    button.onclick=()=>{$('saves').close();begin(entry);};
    const row=document.createElement('div'),backup=document.createElement('button');
    row.className='save-row';backup.textContent='Export';
    backup.setAttribute('aria-label','Export '+entry.name);
    backup.onclick=()=>{
      const link=document.createElement('a');
      link.download=(trial?'wardrobe-':'crossing-')+entry.name.replace(/[^a-z0-9_-]/gi,'_')+'.json';
      link.href=URL.createObjectURL(new Blob([heroFile(entry,trial)],{type:'application/json'}));
      document.body.append(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    };
    row.append(button,backup);list.append(row);
  }
  if(!$('saves').open)$('saves').showModal();
}
function setZone(id){
  resetField();
  if(id==='floes'){
    zones.floes=makeFloes(player.run);
    zoneTerrain.set(id,floeRenderer(zones.floes,loadedArt.get('floes'),loadedArt.get('landmarks'),loadedArt.get('spires')));
  }
  zone=zones[id]??zones.watchfire;
  world.width=zone.width;world.height=zone.height;
  const terrain=zoneTerrain.get(id)??zoneTerrain.get('watchfire');
  if(drawTerrain!==terrain)drawTerrain?.release();
  drawTerrain=terrain;
}
function travelTo(id){
  fires.length=0;
  player.patrol.active=false;
  setZone(id);player.zone=id;
  Object.assign(player,zone.arrival,{action:null,vx:0,vy:0,guard:false});
  effects.length=0;shots.clear();hitPause=0;clearInputs();
  if(!isGuest())resetEncounters();
  else encounters.clear();
  notify(zone.name,3);
  updateHud();
}
function crossGate(deeper=false){
  if(player.zone==='floes'&&!player.run.complete){notify(journal(player));return;}
  if(player.zone==='watchfire'&&!player.scavenged){notify('Recover the company dispatch before crossing.');return;}
  if(player.zone==='watchfire'&&!cleared(player)){notify('Defeat the gate warden before crossing.');return;}
  if(isGuest()){notify('The host leads the party to the next zone.');return;}
  if(coopStarted&&readyTeammates().some(hero=>hero.alive&&distance(hero,deeper?zone.next:zone.gate)>145)){
    notify('Gather the party at the crossing.');return;
  }
  const destination=deeper?'floes':zone.destination;
  if(destination==='floes'){
    player.run={seed:crypto.getRandomValues(new Uint32Array(1))[0],depth:Math.min(9999,player.run.depth+1),complete:false};
    player.cacheClaims=player.cacheClaims.filter(id=>!isDrift(id));
  }
  if(onIce()){notify('Use Lantern Quay to sail back to Hornbach.');return;}
  player.checkpoint=destination==='floes'?'inlet':destination==='beacon'?'beacon':'watchfire';
  travelTo(destination);
  if(coopStarted){coop.send({kind:'travel',zone:destination,run:player.run});sendWorld();}
  restSave();
}
function checkpointZone(checkpoint){return camps[checkpoint].zone;}
function checkpointPoint(checkpoint,rested=player.fire){
  if(checkpoint==='start')return startPoint;
  const camp=camps[checkpoint];
  return {x:camp.x,y:camp.y+57};
}
function retreatParty(){
  const destination=checkpointZone(player.checkpoint);
  if(destination===player.zone)return;
  travelTo(destination);
  if(coopStarted&&!isGuest()){
    restSave();
    coop.send({kind:'travel',zone:destination,run:player.run});
    sendWorld();
  }
}
function respawn(){
  resetField();
  retreatParty();
  Object.assign(player,checkpointPoint(player.checkpoint),{
    renown:0,hp:player.field.health,stamina:player.field.stamina,focus:player.field.focus,
    charges:player.relic?relicCharges:0,relicHits:0,focusHits:0,action:null,
    vx:0,vy:0,recoilX:0,recoilY:0,hurt:0,block:0,crouch:false,guard:false,sprint:false,
    moving:false,exhausted:false,staminaDelay:0,veil:0,reveal:0,rally:0,venom:0,venomTick:0
  });
  hitPause=0;
  if(!coopStarted){resetEncounters();effects.length=0;shots.clear();}
  clearInputs();restSave();updateHud();display('play');
}
function restore(saved,resetWorld=true) {
  const destination=saved?.zone??'watchfire';
  const chosen=readCheckpoint(saved);
  const checkpoint=activeCamps({...saved,zone:destination}).some(c=>c.id===chosen)?chosen:gates[destination][0];
  player.run=readRun(saved?.run);
  setZone(destination);
  const position=checkpointZone(checkpoint)===destination?checkpointPoint(checkpoint,saved?.fire===true):zone.arrival;
  Object.assign(player,{
    ...position,checkpoint,
    id:saved?.id??crypto.randomUUID(),name:'',armor:readArmor(),face:'000',portrait:'neutral',rank:1,renown:0,weapon:'sword',spell:'shadow',
    kit:'scout',gear:startingKits.scout.gear,stats:readStats(startingKits.scout.stats),inventory:kitInventory('scout'),economy:1,relic:false,
    zone:saved?.zone??'watchfire',cacheClaims:[],western:false,southern:false,hexers:false,relay:0,powerRanks:{},powerTier:0,veilKind:'',rally:0,venom:0,venomTick:0,
    scavenged:false,fire:false,dx:1,dy:0,crouch:false,guard:false,sprint:false,exhausted:false,staminaDelay:0,moving:false,action:null,step:0,walk:0,vx:0,vy:0,hurt:0,block:0,recoilX:0,recoilY:0,veil:0,reveal:0
  },saved ?? {},{checkpoint});
  player.field=fieldValues(player.stats,player.gear);
  player.charges=player.relic?relicCharges:0;
  player.relicHits=0;player.focusHits=0;
  player.hp=maxHealth();player.stamina=player.field.stamina;player.focus=player.field.focus;
  player.lessons=saved?.lessons??[];
  player.slots=saved?.slots??[];syncArts(player);resetCombo();
  if(player.inventory.powers.includes('lance')&&player.cacheClaims.includes('beacon-tail')&&!player.inventory.powers.includes('well'))player.inventory.powers.push('well');
  if(player.southern&&!player.inventory.powers.includes('rime'))player.inventory.powers.push('rime');
  player.watch=readWatch(saved?.watch);
  player.patrol=readPatrol(saved?.patrol);
  if(!cleared(player)||onIce()||zone.groups)player.patrol.active=false;
  if(resetWorld)resetEncounters();
  effects.length = 0;shots.clear();hitPause=0;

  updateHud();
}
function isGuest(){return coopStarted&&coop?.role==='guest';}
function readyTeammates(){return [...party.values()].filter(member=>member.hero).map(member=>member.hero);}
function resetEncounters(){
  fires.length=0;
  if(onIce()){
    if(!player.watch.finished)player.watch.marks=0;
    encounters=populate(encounters,player.watch,1+readyTeammates().length,true);
    return;
  }
  encounters=new Map();scaleEncounters();}
function scaleEncounters(){if(onIce()){populate(encounters,player.watch,1+readyTeammates().length);return;}
  const groups=zone.groups?.filter(g=>!g.id.startsWith('warden-')||marks(player)>=zone.mission.quota&&!player.run.complete);
  prepareEncounters(encounters,1+readyTeammates().length,false,player.zone,groups);
  if(player.zone==='watchfire'&&player.western){
    for(const [id,e] of encounters)if(id.startsWith('western-')&&e.hp>0)encounters.delete(id);
  }
}
function threatened(){return [...encounters.values()].some(enemy=>liveEnemy(enemy)&&enemy.alert);}
function watchfireOccupied(){
  const camp=campAt(player,player);
  return !camp||[...encounters.values()].some(enemy=>liveEnemy(enemy)&&campAt(player,enemy)===camp);
}
function nearestDrop(point){
  return [...encounters.values()].find(enemy=>enemy.drop&&enemy.dead<.08&&distance(point,enemy)<72);
}
function maxHealth() { return player.field.health; }
function distance(a,b) { return Math.hypot(a.x-b.x,a.y-b.y); }
function insideWall(x,y) {
  return zone.walls.some(([left,top,w,h])=>x>=left-10&&x<=left+w+10&&y>=top-7&&y<=top+h+7);
}
function move(who,dx,dy) {
  const x = clamp(who.x+dx,49,world.width-49);
  const y = clamp(who.y+dy,70,world.height-62);
  if(!insideWall(x,who.y)) who.x=x;
  if(!insideWall(who.x,y)) who.y=y;
}
function clearInputs() {
  if(player.action?.holding)player.action=null;
  attackHold=null;mouseGuard=false;
  keys.clear();
  bufferedAction=null;resetCombo();
  guardPointer=null;
  sprintPointer=null;
  player.guard=false;
  player.sprint=false;
  stick.id = null;
  stick.x = stick.y = 0;
  $('stick').firstElementChild.style.transform='';
}
function display(next) {
  narrator.pause();
  state = next;
  const cover=next==='start'||next==='title';
  $('cover').hidden = !cover;
  canvas.hidden = cover;
  $('press-start').hidden=next!=='start';
  $('title-menu').hidden=next!=='title';
  $('settings').hidden=next==='start';
  $('hud').hidden = next !== 'play';
  $('controls').hidden = next !== 'play';
  syncChatVisibility();
  $('dialogue').hidden = !['intro','death','dispatch'].includes(next);
  $('chapter').hidden = !['waking','intro','reveal'].includes(next);
  if (next !== 'play') clearInputs();
  else canvas.focus({preventScroll:true});
}
function begin(saved) {
  if (!assetsReady) return;
  endingPages=[];sound.start();
  guestSolo=null;
  restore(saved);
  line = wake = 0;
  sound.state('crossing');
  if(trial&&!saved){display('customization');openCharacter('new');}
  else display(saved ? 'play' : 'waking');
}
const narrator=new Audio();
narrator.preload='none';
function narrate(key){
  narrator.pause();
  if(!settings.voice||!key||document.hidden)return;
  const heroVoice=['orders','log','muster0','muster1'].includes(key);
  narrator.src=key==='bell'?'./assets/voice/bell.mp3':'./assets/chronicle/'+key+(heroVoice?'-'+player.portrait:'')+'.mp3'+(heroVoice?'':'?v=2');
  narrator.volume=settings.voice;
  narrator.play().catch(()=>{});
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)narrator.pause();});
window.addEventListener('pagehide',()=>narrator.pause());
function showLine(speaker,words,label='Continue') {
  const voices={'Dispatch to Hornbach':'orders','Three white flashes':'signal','Hornbach · Dawn':'dawn',
    'Winter Crossing · The End':'end'+(Number(player.southern)+2*Number(player.cacheClaims.filter(id=>id.startsWith('beacon-')).length===2)),
    'The Hornbach watch':'watch','The last crossing':'last','The ice claims another':'rise'};
  narrate(!speaker?'wake'+story.indexOf(words):speaker.endsWith('Last of the watch')?'muster'+Number(player.relic):voices[speaker]);
  $('speaker').textContent = speaker;
  $('speaker').hidden = !speaker;
  $('line').textContent = words;
  $('next').textContent = label;
  $('next').focus({preventScroll:true});
  sound.play('panel');
}
function notify(text,seconds=2.3) {
  $('notice').textContent = text;
  noticeUntil = now+seconds;
}
function updateHud() {
  const health = Math.round(player.hp / maxHealth() * 100), stamina = Math.floor(100*player.stamina/player.field.stamina);
  for (const [name,value] of [['health',health],['stamina',stamina]]) {
    const bar = document.querySelector('.'+name);
    bar.setAttribute('aria-valuenow',String(value));
    bar.firstElementChild.style.transform = 'scaleX(' + value/100 + ')';
  }
  const currentOrder=player.zone==='watchfire'&&player.scavenged&&!player.relic&&distance(player,relicSupply)<190?'Collect the glowing reliquary · '+(relicSupply.y>player.y?'S':'N')+(relicSupply.x>player.x?'E':'W'):player.zone==='floes'?driftGoal(player,zone,encounters.values()):onIce()?watchGoal(player.watch,encounters):lastStand(encounters)||(player.patrol?.active?huntObjective(player,encounters.values()):objective(player,encounters.values()));
  if($('objective').textContent!==currentOrder)$('objective').textContent=currentOrder;
  $('hero-name').textContent=player.name;
  const chain=player.action?.kind==='attack'?player.action.beat:null;
  if(chain){
    $('chain').textContent=(chain.step+1)+' / '+chain.length+'   '+chain.name+(player.action.charged||player.action.held>=.42?' ✦':'');
    $('chain').dataset.final=String(chain.final);
  }
  $('chain').hidden=!chain&&now>=comboUntil;
  const pips=$('focus-track');
  if(pips.childElementCount!==player.field.focus){
    pips.replaceChildren(...Array.from({length:player.field.focus},()=>document.createElement('i')));
  }
  for(let i=0;i<pips.children.length;i++){
    const charge=i<player.focus?1:i===player.focus?player.focusHits/(blessed(2)?2:3):0;
    pips.children[i].style.setProperty('--charge',Math.floor(charge*100)+'%');
  }
  $('power-hud').textContent=player.spell?'Grade '+grades[player.powerTier]+' · '+powerNames[player.spell]:'';
  $('next-power').hidden=nextTier(player,1)===player.powerTier;
  $('next-power').textContent='Next · '+grades[nextTier(player,1)];
  const conditions=activeStatuses(player);
  $('status-badge').hidden=!conditions.length;
  $('status-badge').textContent=conditions.map(([,condition])=>condition.name).join(' · ');
  $('resources').textContent = 'Rank ' + player.rank + ' · ' + player.focus + ' focus'
    +(player.focus<player.field.focus&&player.focusHits?' ('+player.focusHits+(blessed(2)?'/2)':'/3)'):'')+' · '+player.renown+' renown'
    +(coopStarted?' · Party '+(1+readyTeammates().length):'');
  $('relic-hud').hidden=!player.relic;
  $('relic-hud').textContent=player.charges?'Heal ready · H':player.relicHits+(blessed(0)?'/2':'/4')+' hits to heal · H';
  const heal=document.querySelector('[data-action=heal]'),spell=document.querySelector('[data-action=cast]');
  heal.dataset.unavailable=String(!player.relic||!player.charges);
  heal.textContent=!player.relic?'Heal · locked':player.charges?'Heal · ready':'Heal · '+player.relicHits+(blessed(0)?'/2':'/4');
  spell.dataset.unavailable=String(!player.spell||player.focus<focusCost(player.spell,player.powerTier));
  spell.textContent=!player.spell?'Art · none':'Art '+grades[player.powerTier]+' · '+player.focus+'/'+focusCost(player.spell,player.powerTier);
  const bash=document.querySelector('[data-action=bash]');
  bash.hidden=player.weapon!=='crossbow';
  bash.dataset.unavailable=String(player.stamina<crossbowBash.cost);
  document.querySelector('[data-action=crouch]').setAttribute('aria-pressed',String(player.crouch));
  document.querySelector('[data-action=guard]').setAttribute('aria-pressed',String(player.guard));
  document.querySelector('[data-action=sprint]').setAttribute('aria-pressed',String(player.sprint));
  syncChatVisibility();
}
function syncChatVisibility(){
  const shown=state==='play'&&coopStarted&&party.size>0;
  $('party-chat').hidden=!shown;
  if(!shown)setChatOpen(false);
}
function setChatOpen(open){
  $('chat-panel').hidden=!open;
  $('chat-toggle').setAttribute('aria-expanded',String(open));
  if(open){
    $('chat-unread').hidden=true;
    $('chat-history').scrollTop=$('chat-history').scrollHeight;
    clearInputs();
  }
}
function cleanChat(value){
  if(typeof value!=='string')return '';
  const trimmed=value.replace(/\p{Cc}/gu,' ').trim();
  return Array.from(trimmed).slice(0,chatLimit).join('');
}
function chatWords(text){
  const lines=[];
  let remaining=Array.from(text);
  while(remaining.length&&lines.length<5){
    let offset=Math.min(30,remaining.length);
    const end=remaining.slice(0,offset).lastIndexOf(' ');
    if(remaining.length>offset&&end>=27)offset=end;
    lines.push(remaining.slice(0,offset).join(''));
    remaining=remaining.slice(offset);
    if(remaining[0]===' ')remaining.shift();
  }
  return lines;
}
function appendChat(id,name,text,own=false){
  text=cleanChat(text);
  if(!text)return;
  const history=$('chat-history');
  const atEnd=history.scrollHeight-history.clientHeight-history.scrollTop<32;
  const line=document.createElement('li'),author=document.createElement('strong');
  author.textContent=(cleanName(name)||'Party member')+': ';
  line.append(author,document.createTextNode(text));history.append(line);
  while(history.children.length>chatHistoryLimit)history.firstChild.remove();
  if(atEnd||own)history.scrollTop=history.scrollHeight;
  chatBubbles.set(id,{lines:chatWords(text),until:performance.now()+5000});
  if(!own){
    if($('chat-panel').hidden)$('chat-unread').hidden=false;
    sound.play('chat');
  }
}
function clearChat(){
  chatBubbles.clear();
  $('chat-history').replaceChildren();
  $('chat-unread').hidden=true;
  $('chat-text').value='';
  $('chat-length').textContent='0 / '+chatLimit;
  chatSentAt=-Infinity;
  setChatOpen(false);
}
$('chat-toggle').addEventListener('click',()=>setChatOpen($('chat-panel').hidden));
$('chat-text').addEventListener('input',event=>{
  const input=event.target;
  const chars=Array.from(input.value);
  if(chars.length>chatLimit)input.value=chars.slice(0,chatLimit).join('');
  $('chat-length').textContent=Math.min(chars.length,chatLimit)+' / '+chatLimit;
});
$('chat-form').addEventListener('submit',event=>{
  event.preventDefault();
  const input=$('chat-text'),text=cleanChat(input.value);
  if(!text||!coopStarted||now-chatSentAt<.65)return;
  if(isGuest()){
    if(!coop.send({kind:'chat-request',text}))return;
  }else{
    if(!coop.send({kind:'chat',id:'host',name:player.name,text}))return;
    appendChat('host',player.name,text,true);
  }
  chatSentAt=now;input.value='';$('chat-length').textContent='0 / '+chatLimit;
});
function makeArmorOptions(choices=armorChoices){
  for(const [part,options] of Object.entries(choices)){
    const group=document.createElement('fieldset');
    const legend=document.createElement('legend');
    legend.textContent={hair:'Hair',skin:'Skin',eyes:'Eyes',cloak:'Scarf & tabard',plate:'Armor',trim:'Trim'}[part];
    const selected=document.createElement('span');
    selected.id='dye-'+part;
    legend.append(selected);
    group.append(legend);
    for(const option of options){
      const label=document.createElement('label');
      const input=document.createElement('input');
      const swatch=document.createElement('i');
      swatch.style.setProperty('--swatch',option.color);
      input.type='radio';input.name=part;input.value=option.id;
      label.title=part==='plate'&&option.id==='steel'?'Original finish':option.label;
      input.setAttribute('aria-label',label.title);
      label.append(input,swatch);
      group.append(label);
    }
    $('armor-choices').append(group);
  }
}
function draftKit(){
  if(characterOrigin!=='new')return player;
  const base=startingKits[$('kit-select').value];
  return trial?{...base,gear:$('try-armor').value,weapon:$('try-weapon').value}:base;
}
const features=['hair','skin','eyes'];
const lore={
  scout:'Draegath scouts slip past the Horde under a veil of shadow.',
  watch:'The Steibach watch holds the line behind a ward and a two-handed blade.',
  mage:'Valcori acolytes channel radiant fire from behind the shield line.',
  orb:'Hornbach keepers use the Black Orb to find unseen threats.',
  arbalist:'Draegath marksmen loose long-range bolts that scale with Precision.',
  soldier:'Rotian infantry rally their comrades when the line begins to break.',
  scoutLeather:'Light leathers favor fast footwork. Speed raises health.',
  valcoriCloth:'Ceremonial robes offer little protection. Health follows overall grade.',
  watchPlate:'Layered plate rewards endurance. Vitality raises health.',
  banditLeather:'Rimecut raiders wear reinforced hides for ambushes on the ice.',
  heavy:'A two-handed watch blade with a slow, punishing sweep.',
  sword:'The balanced service sword issued to Rotian infantry.',
  staff:'A Valcori focus for magic and close-range strikes.',
  crossbow:'A field bow for steady ranged attacks. Damage scales with Precision.',
  dirk:'A quick, short blade carried by Rimecut raiders.'
};
function resetTrialEquipment(){
  $('class-look').value=$('kit-select').value;
  const base=startingKits[$('kit-select').value];
  $('try-armor').value=base.gear;
  $('try-weapon').value=base.weapon;
}
function drawFieldPreview(){
  const preview=$('field-preview'),output=preview.getContext('2d');
  const {gear,weapon}=draftKit(),material=protection[gear].type;
  const facing=appearanceDraft.facing;
  if(wardrobe){
    wardrobe.preview(preview,appearanceDraft,draftKit(),false);
    preview.setAttribute('aria-label',itemName(weapon)+' · '+itemName(gear)+' · '+['Front','Right','Back','Left'][facing]);
    return;
  }
}
function setPreview(field){
  $('field-preview').hidden=!field;
  $('turn-left').hidden=$('turn-right').hidden=!field;
  $('cycle-preview').hidden=!field;
  $('change-view').textContent=field?'Close-up':'Field view';
  if(field)drawFieldPreview();
}
function creatorPanel(training){
  $('starting-kit').hidden=!training;
  $('appearance-panel').hidden=training;
  $('tab-training').setAttribute('aria-pressed',String(training));
  $('tab-appearance').setAttribute('aria-pressed',String(!training));
  document.querySelector('.creator-scroll').scrollTop=0;
  setPreview(training);
}
$('tab-appearance').onclick=()=>creatorPanel(false);
$('tab-training').onclick=()=>creatorPanel(true);
$('change-view').onclick=()=>setPreview($('field-preview').hidden);
for(const [id,step] of [['turn-left',-1],['turn-right',1]]){
  $(id).onclick=()=>{
    appearanceDraft.facing=(appearanceDraft.facing+step+4)%4;
    drawFieldPreview();
  };
}
async function drawPortrait(){
  const revision=++portraitRevision;
  const portrait=$('portrait'),id=appearanceDraft.portrait;
  features.forEach((key,i)=>{
    $('dye-'+key).textContent=wardrobe.palettes[i][appearanceDraft.face[i]];
    document.querySelectorAll('#armor-choices input[name="'+key+'"]').forEach((el,j)=>{
      el.nextElementSibling.style.setProperty('--swatch',wardrobe.swatch(i,j,id));
    });
  });
  const armor=appearanceDraft.armor;
  for(const [part,value] of Object.entries(armor)){
    $('dye-'+part).textContent=part==='plate'&&value==='steel'?'Original finish':armorChoices[part].find(option=>option.id===value).label;
  }
  if(!$('field-preview').hidden)drawFieldPreview();
  $('portrait-retry').hidden=true;
  portrait.setAttribute('aria-busy','true');
  try{
    if(wardrobe){
      wardrobe.preview(portrait,appearanceDraft,draftKit(),true);
      portrait.setAttribute('aria-label',id+' · '+itemName(draftKit().gear));
      return;
    }
  }catch{
    if(revision!==portraitRevision)return;
    portrait.getContext('2d').clearRect(0,0,portrait.width,portrait.height);
    $('portrait-retry').hidden=false;
  }finally{
    if(revision===portraitRevision)portrait.setAttribute('aria-busy','false');
  }
}
$('portrait-retry').onclick=()=>void drawPortrait();
function setDyeMode(face){
  $('face-tab').setAttribute('aria-pressed',String(face));
  $('gear-tab').setAttribute('aria-pressed',String(!face));
  for(const group of $('armor-choices').children)group.hidden=features.includes(group.querySelector('input').name)!==face;
}
function openCharacter(origin){
  characterOrigin=origin;
  appearanceDraft={face:player.face||'000',portrait:player.portrait,armor:readArmor(player.armor),facing:0};
  $('character-title').textContent=origin==='new'?'The Survivor':'Refit armor';
  $('confirm-character').textContent=origin==='new'?'Begin crossing':'Wear this armor';
  $('cancel-character').hidden=origin==='new'&&coopStarted;
  $('cancel-character').textContent=origin==='new'?'Title':'Cancel';
  $('character-name').value=player.name;
  $('character-name').setCustomValidity('');
  {
    $('class-label').hidden=origin!=='new';
    if(!$('dye-hair'))makeArmorOptions(Object.fromEntries(features.map((key,i)=>[key,wardrobe.palettes[i].map((label,j)=>({id:String(j),label,color:wardrobe.swatch(i,j,appearanceDraft.portrait)}))])));
    features.forEach((key,i)=>$('character-form').elements.namedItem(key).value=appearanceDraft.face[i]);
    setDyeMode(true);
  }
  $('creator-tabs').hidden=origin!=='new';
  const form=$('character-form');
  form.elements.namedItem('portrait').value=appearanceDraft.portrait;
  for(const [part,value] of Object.entries(appearanceDraft.armor))form.elements.namedItem(part).value=value;
  if(origin==='new'){
    $('kit-select').value='scout';
    resetTrialEquipment();
    $('training-select').value=startingKits.scout.training;
    updateKitSummary();
  }
  creatorPanel(false);
  $('character').showModal();
  $(origin==='new'?'tab-appearance':'change-view').focus({preventScroll:true});
  void drawPortrait();
}
$('cancel-character').onclick=()=>{
  $('character').close();
  if(characterOrigin==='new'){
    display('title');sound.state('title');updateTitle();
  }
};
makeArmorOptions();
for(const [id,entry] of Object.entries(startingKits)) $('kit-select').add(new Option(entry.name,id));
for(const name of statNames)$('training-select').add(new Option(name+' +1 grade',name));
function trainedStats(selected){
  const stats=readStats(selected.stats);
  stats[$('training-select').value]++;
  return stats;
}
function updateKitSummary(){
  const selected=draftKit();
  const trained=trainedStats(selected);
  const values=fieldValues(trained,selected.gear);
  sheetDefinition('kit-stats',statNames.map(name=>[name,grades[selected.stats[name]]+(trained[name]!==selected.stats[name]?' → '+grades[trained[name]]:'')]));
  const rows=$('kit-stats').querySelectorAll('dd');
  statNames.forEach((name,i)=>{
    rows[i].style.setProperty('--fill',trained[name]*33.333+'%');
    rows[i].classList.toggle('trained',trained[name]!==selected.stats[name]);
  });
  sheetDefinition('kit-vitals',[['Grade',characterGrade(trained)],['Health',values.health],['Stamina',values.stamina],['Focus',values.focus]]);
  $('kit-summary').textContent=[lore[$('kit-select').value],lore[selected.gear],lore[selected.weapon], 'Grade F · '+powerNames[selected.spell]+' — '+powerDesc[selected.spell], 'First lesson · '+training[$('kit-select').value].slice(0,2).map(id=>powerNames[id]).join(' or ')].join('\n')+'\n'+itemName(selected.weapon)+' · '+itemName(selected.gear);
  $('training-summary').textContent=statDescriptions[$('training-select').value];
}
$('kit-select').addEventListener('change',()=>{
  resetTrialEquipment();
  $('training-select').value=startingKits[$('kit-select').value].training;
  updateKitSummary();
  if(wardrobe)void drawPortrait();
  setPreview(true);
});
{
  for(const [key,value] of Object.entries(startingKits))$('class-look').add(new Option(value.name,key));
  $('class-look').onchange=()=>{
    $('kit-select').value=$('class-look').value;
    resetTrialEquipment();
    $('training-select').value=startingKits[$('kit-select').value].training;
    updateKitSummary();void drawPortrait();
  };
  $('face-tab').onclick=()=>setDyeMode(true);
  $('gear-tab').onclick=()=>setDyeMode(false);
  for(const [id,items] of [['try-armor',['scoutLeather','valcoriCloth','watchPlate']],['try-weapon',Object.keys(kit)]]){
    const control=$(id);
    for(const item of items)control.add(new Option(itemName(item),item));
    control.onchange=()=>{
      updateKitSummary();setPreview(true);void drawPortrait();
    };
  }
}
$('training-select').addEventListener('change',updateKitSummary);
$('character-form').addEventListener('change',event=>{
  const {name,value}=event.target;
  if(features.includes(name)){
    appearanceDraft.face=features.map(key=>$('character-form').elements.namedItem(key).value).join('');
    void drawPortrait();return;
  }
  if(name==='portrait'&&portraits.includes(value)){
    appearanceDraft.portrait=value;
    setPreview(false);
  }
  else if(name in armorChoices) appearanceDraft.armor=readArmor({...appearanceDraft.armor,[name]:value});
  else return;
  $('character-title').textContent=characterOrigin==='new'?'The Survivor':'Refit armor';
  void drawPortrait();
});
$('character').addEventListener('cancel',event=>{if(characterOrigin==='new') event.preventDefault();});
$('character-form').addEventListener('submit',event=>{
  event.preventDefault();
  const name=cleanName($('character-name').value);
  if(!name){$('character-name').setCustomValidity('Enter your hero’s name.');$('character-name').reportValidity();return;}
  player.name=name;
  player.armor=readArmor(appearanceDraft.armor);
  player.portrait=appearanceDraft.portrait;player.face=appearanceDraft.face;
  $('character').close();
  if(characterOrigin==='new'){
    player.kit=$('kit-select').value;
    const chosen=draftKit();
    player.weapon=chosen.weapon;player.spell=chosen.spell;player.gear=chosen.gear;
    player.inventory=kitInventory(player.kit);
    if(trial){
      player.inventory.weapons=Object.keys(kit);
      player.inventory.armor=['scoutLeather','watchPlate','valcoriCloth'];
    }
    player.powerRanks=learnRanks(null,player.inventory.powers);
    player.powerTier=0;player.lessons=[];player.slots=[];syncArts(player);
    player.stats=trainedStats(chosen);
    player.field=fieldValues(player.stats,player.gear);
    player.hp=player.field.health;player.stamina=player.field.stamina;player.focus=player.field.focus;
  }

  restSave();
  if(characterOrigin==='new'){
    display('play');
    if(coopStarted) coop.send({kind:'ready'});
  }
  if(!storageOk)notify('This browser could not save the hero.');
  updateHud();
});
$('character-name').addEventListener('input',event=>{
  const input=event.target;
  input.setCustomValidity('');
  if(!event.isComposing&&Array.from(input.value).length>28)input.value=Array.from(input.value).slice(0,28).join('');
});
const powerDesc={
  quarrel:'Shoot a heavy bolt in your facing direction. Damage scales with Precision.',
  shadow:'Break pursuit. Attacking or casting an offensive art reveals you.',
  ward:'Absorb most of the next blow.',
  orb:'Reveal enemies beyond your view.',
  lance:'Aim a bolt of radiant fire in the direction you face.',
  rally:'Recover stamina faster for a short time.'
};
function fillEquipment(id,items,active,allowEmpty=false){
  const select=$(id);
  select.replaceChildren();
  if(allowEmpty)select.add(new Option('No power equipped',''));
  for(const item of items)select.add(new Option(itemName(item),item));
  select.value=active;
}
function restLabels(){
  fillEquipment('weapon',player.inventory.weapons,player.weapon);
  fillEquipment('gear',player.inventory.armor,player.gear);
  syncArts(player);
  const selector=$('art-grade');
  selector.replaceChildren(...grades.map((grade,i)=>{
    const label=player.slots[i]?powerNames[player.slots[i]]:i<=maxGrade(player.rank)?'Learn an art in Character':'Unlock at rank '+artRanks[i];
    const option=new Option(grade+' · '+label,i);
    option.disabled=!player.slots[i];
    return option;
  }));
  selector.value=player.powerTier;
  fillEquipment('spell',choices(player,player.powerTier),player.spell);
  $('art-guide').textContent=schools[player.kit].name+' · Earn lessons by training attributes in Character. E / D / C / B / A open at ranks 2 / 3 / 4 / 7 / 10. Find other schools’ arts in caches or from enemies. Scroll or use 1–6 to select, Q to cast.';
  $('weapon-art').dataset.icon=player.weapon;
  $('spell-art').dataset.icon=player.spell||'none';
  $('spell-art').hidden=!!techniques[player.spell]||player.spell==='quarrel';
  $('gear-art').dataset.icon=player.gear;
  const armor=protection[player.gear],blade=kit[player.weapon];
  $('weapon-note').textContent=beat(player.weapon).length+' hit chain · '+(blade.damage+(blade.ranged?player.field.ranged:player.field.melee))+(blade.ranged?' bolt damage':' melee damage')+' · '+beat(player.weapon).cost+' stamina to open';
  if(blade.ranged)$('weapon-note').textContent+=' · Bash '+(crossbowBash.damage+player.field.melee)+' damage / '+crossbowBash.cost+' stamina';
  $('spell-note').textContent=(techniques[player.spell]?.[2]??powerDesc[player.spell])+' · '+focusCost(player.spell,player.powerTier)+' focus';
  const level=player.powerRanks[player.spell]??0,cost=powerTierCost(level);
  $('power-upgrade').hidden=!!techniques[player.spell]||!player.spell;
  $('power-upgrade').textContent=Number.isFinite(cost)?'Unlock '+grades[level+1]+' · '+cost+' renown':'A grade unlocked';
  $('power-upgrade').disabled=player.renown<cost||level>=maxGrade(player.rank);
  $('gear-note').textContent=armor.type+' armor · '+player.field.health+' HP · Scales with '+armor.stat;
  {
    $('gear-note').textContent+=' · '+lore[player.gear];
    $('weapon-note').textContent+=' · '+lore[player.weapon];
  }
  const next=Math.min(...statNames.map(name=>upgradeCost(player.stats[name])));
  $('camp-name').textContent=campAt(player,player)?.name??zone.name;
  watchLabels();
  $('hunt').hidden=!!zone.groups||onIce()||!cleared(player);
  if(!zone.groups&&!onIce()&&cleared(player)){
    $('hunt-info').textContent=patrolBrief(player);
    $('hunt-toggle').disabled=isGuest();
    $('hunt-toggle').textContent=isGuest()?'Host leads the hunt':player.patrol.active?'Stand down':'Rest and start hunt';
  }
  $('rest-info').textContent=player.renown+' renown'+(Number.isFinite(next)?' · Train an attribute from '+next+' renown':' · All attributes at grade A');
}
function drawStatusList(){
  const descriptions=activeStatuses(player).map(([id,status])=>[status.name,status.detail+' · '+Math.ceil(statusTime(player,id))+' s']);
  if(onIce()){const [name,description]=blessings[player.watch.blessing];descriptions.push([name,description],[plan(player.watch).name,plan(player.watch).rule]);}
  sheetDefinition('active-statuses',descriptions.length?descriptions:[['None','Your hero has no active buffs or banes.']]);
}
function sheetDefinition(id,entries){
  const root=$(id);root.replaceChildren();
  for(const [title,description] of entries){
    const dt=document.createElement('dt'),dd=document.createElement('dd');
    dt.textContent=title;dd.textContent=description;root.append(dt,dd);
  }
}
function drawSheet(){
  drawStatusList();
  const values=player.field,armor=protection[player.gear];
  $('company-orders').textContent=onIce()?brief(player.watch):player.patrol.active?patrolBrief(player):journal(player);
  $('side-orders').replaceChildren(...(onIce()?watchOrders(player.watch):sideOrders(player)).map(([done,label])=>{
    const li=document.createElement('li');li.textContent=(done?'✓ ':'○ ')+label;return li;
  }));
  const [,end]=gates[player.zone];
  $('camp-orders').textContent='Return point · '+camps[player.checkpoint].name+'   /   '+camps[end].name+(cleared(player)?' open':' locked');
  $('sheet-name').textContent=player.name;
  $('sheet-rank').textContent='Rank '+player.rank+' · Character grade '+characterGrade(player.stats)+' · '+startingKits[player.kit].name;
  $('sheet-points').textContent=player.renown+' personal renown · Grade costs 7 / 14 / 28 / 56 / 112';
  const numbers={
    Strength:'+'+values.melee+' melee damage',
    Precision:(kit.crossbow.damage+values.ranged)+' crossbow damage · '+Math.round(183*values.sight)+' standing detection range',
    Intelligence:values.focus+' max focus · '+values.spellDamage+' radiant lance damage',
    Vitality:values.stamina+' max stamina · −'+values.guardDiscount+' guard stamina cost',
    Speed:Math.round(values.pace*100)+'% travel speed · '+values.dodgeCost+' stamina per dodge'
  };
  const list=$('sheet-stats');list.replaceChildren();
  for(const name of statNames){
    const grade=player.stats[name],cost=upgradeCost(grade),row=document.createElement('div');
    const title=document.createElement('strong'),desc=document.createElement('small'),button=document.createElement('button');
    row.className='stat-row';
    title.textContent=name+' · '+grades[grade];desc.textContent=numbers[name]+'. '+statDescriptions[name];
    button.textContent=grade===5?'Grade A':grades[grade]+' to '+grades[grade+1]+' · '+cost;
    button.setAttribute('aria-label','Raise '+name+' to grade '+(grades[grade+1]??'A')+' for '+cost+' renown');
    button.disabled=grade===5||player.renown<cost||!$('rest').open;
    button.addEventListener('click',()=>{
      if(player.renown<cost||player.stats[name]!==grade||!$('rest').open)return;
      const before=player.field;
      player.stats[name]++;player.renown-=cost;player.rank++;
      syncArts(player);
      player.field=fieldValues(player.stats,player.gear);
      player.hp+=player.field.health-before.health;
      player.stamina+=player.field.stamina-before.stamina;
      player.focus+=player.field.focus-before.focus;
      restLabels();updateHud();drawSheet();restSave();sound.play('save');
      if(available(player).length)$('academy').scrollIntoView({block:'nearest'});
    });
    row.append(title,desc,button);list.append(row);
  }
  const options=available(player).reverse(),points=credits(player);
  $('academy').hidden=!$('rest').open||!options.length||!points;
  $('academy').querySelector('h3').textContent=schools[player.kit].name;
  $('lesson-count').textContent=points+' lesson'+(points===1?'':'s')+' available. Choose an art to learn and equip, or save your lessons.';
  $('lesson-options').replaceChildren(...options.map(id=>{
    const [tier,name,description]=techniques[id];
    const button=document.createElement('button'),title=document.createElement('b'),info=document.createElement('small');
    button.dataset.lesson=id;
    title.textContent=grades[tier]+' · '+name+' · '+focusCost(id,tier)+' focus';
    info.textContent=description;
    button.append(title,info);
    button.onclick=()=>{
      if(!$('rest').open||!train(player,id))return;
      restSave();restLabels();updateHud();drawSheet();sound.play('save');
      $('sheet-points').textContent='Learned '+name+' · Equipped at '+grades[tier]+' · '+player.renown+' renown';
    };
    return button;
  }));
  const powerInfo=(techniques[player.spell]?.[2]??powerDesc[player.spell])+' · '+focusCost(player.spell,player.powerTier)+' focus';
  sheetDefinition('sheet-loadout',[
    [itemName(player.weapon),(kit[player.weapon].damage+(kit[player.weapon].ranged?values.ranged:values.melee))+' damage · '+beat(player.weapon).cost+' base stamina · '+beat(player.weapon).length+' hit chain'],
    [armor.name,armor.type+' · '+values.health+' max HP · Scales with '+armor.stat],
    [powerNames[player.spell]??'No power equipped',powerInfo],
    ...grades.map((g,i)=>[g+' · '+(powerNames[player.slots[i]]??'Rank '+artRanks[i]),player.slots[i]?(techniques[player.slots[i]]?.[2]??powerDesc[player.slots[i]]):i<=maxGrade(player.rank)?'Choose a lesson or recover an art from enemies.':'Raise attributes at camp to unlock.'])
  ]);
  const listItems=items=>items.map(itemName).join(' · ')||'None';
  sheetDefinition('sheet-inventory',[
    ['Weapons',listItems(player.inventory.weapons)],['Armor',listItems(player.inventory.armor)],
    ['Powers',player.inventory.powers.map(id=>powerNames[id]+' · '+grades[techniques[id]?.[0]??player.powerRanks[id]??0]).join(' / ')||'None'],['Sylithia’s field reliquary',player.relic?player.charges+'/'+relicCharges+' charge · '+relicHealing+' HP · Refill with '+(blessed(0)?'two':'four')+' landed strikes or rest':'Look for Church supplies near the fallen company or the watchfire.']
  ]);
  sheetDefinition('sheet-skills',[
    [schools[player.kit].name+' · '+credits(player)+' unspent lessons','Train at camp. Other schools’ arts must be recovered in the field.'],
    ...schools[player.kit].rows.map((row,i)=>[grades[i+1]+' · Rank '+artRanks[i+1],row.map(([id])=>(player.inventory.powers.includes(id)?'✓ ':'')+powerNames[id]).join(' / ')]),
    ['Foreign arts','Bandits carry scout and marksman arts. Stalkers carry infantry and guard arts. Hexers carry augur arts and Cinderkin carry acolyte arts. Hunt drift wardens for B and A arts.'],
    ['Weapon training · '+grades[player.stats.Strength],'Turn with movement before striking or casting. Land three basic hits to recover 1 focus and four to refill your reliquary.'],
    ...(player.weapon==='crossbow'?[['Crossbow bash','Press F or tap Bash at close range. '+(crossbowBash.damage+values.melee)+' damage · '+crossbowBash.cost+' stamina.']]:[]),
    ['Guard · '+grades[player.stats.Vitality],'Hold right click or the on-screen guard button. A normal stalker strike costs '+Math.max(8,29-values.guardDiscount)+' stamina to block.'],
    ['Quiet Step · '+grades[player.stats.Precision],'Crouch to reduce detection.'],
    ['Sprint · '+grades[player.stats.Speed],'Hold Shift or the on-screen Sprint button. Costs 20 stamina per second.'],
    ['Dodge · '+grades[player.stats.Speed],'Dodge in your current facing direction. Costs '+values.dodgeCost+' stamina.']
  ]);
  $('sheet-context').textContent=$('rest').open?'Spend personal renown here. Rest and save to keep these changes.':'Train attributes and change equipment at an open camp.';
}
function openSheet(){
  if(state!=='play'||$('hero-sheet').open||$('options').open||$('character').open)return;
  clearInputs();drawSheet();$('hero-sheet').showModal();
}
$('hero-sheet-button').addEventListener('click',openSheet);
$('rest-sheet').addEventListener('click',openSheet);
$('close-sheet').addEventListener('click',()=>$('hero-sheet').close());
$('hero-sheet').addEventListener('close',()=>{if(!$('rest').open)canvas.focus({preventScroll:true});});
function nearbyCache(who){
  return zone.caches.find(cache=>!cache.captain&&!player.cacheClaims.includes(cache.id)&&distance(who,cache)<70);
}
function claimCache(cache,peer){
  if(!cache||player.cacheClaims.includes(cache.id))return;
  if(guarded(cache,encounters)){
    if(peer)coop.send({kind:'guarded'},peer);
    else notify('Defeat both marked sentries to recover the log.');
    return;
  }
  player.cacheClaims.push(cache.id);
  const loot={renown:zone.groups?4:0,item:cache.item};
  if(zone.groups){
    if(zone.mission.mode==='raid'){
      lightFuse(cache.x,cache.y,1.28,null,true);
      sound.play('alert');
    }else if(marks(player)===1)loot.log=true;
    if(marks(player)===zone.mission.quota)scaleEncounters();
  }
  if(peer)coop.send({kind:'loot-granted',loot},peer);
  else giveLoot(loot);
  restSave();
}
const fires=[];
const onIce=()=>player.zone==='dial';
const cursed=n=>onIce()&&!player.watch.finished&&(player.watch.night-1)%5===n;
const blessed=n=>onIce()&&player.watch.blessing===n;
for(const [i,[name,detail]] of blessings.entries())$('blessing').add(new Option(name+' · '+detail,i));
function watchLabels(){
  $('camp-district').textContent='Kingdom watch · '+zone.name;
  $('camp-story').hidden=player.relay===3;
  $('camp-story-text').textContent=player.patrol.active?patrolBrief(player):journal(player);
  $('camp-jump').hidden=player.relay!==3;
  $('camp-jump').textContent=onIce()?'Night orders · Return to Hornbach ↓':'Thirty nights on the ice ↓';
  $('watch-menu').hidden=player.relay!==3;
  if(player.relay!==3)return;
  const w=player.watch,here=onIce(),next=w.finished?w.night%30+1:w.night;
  $('watch-track').replaceChildren(...Array.from({length:30},(_,i)=>{
    const mark=document.createElement('i');
    mark.className=i<w.night-1+Number(w.finished)?'held':i===w.night-1?'current':'';
    return mark;
  }));
  $('watch-brief').textContent=(w.finished?'Night '+w.night+' held. ':'')+(here&&!w.finished?brief(w):brief({...w,night:next,marks:0}));
  $('blessing').value=w.blessing;
  $('blessing-label').hidden=isGuest()||here&&!w.finished;
  $('embark').hidden=isGuest()||here&&!w.finished;
  $('embark').textContent='Begin night '+next+' · Astrolabe';
  $('ashore').hidden=!here||isGuest();
}
function departWatch(returning){
  if(isGuest()||player.relay!==3||returning&&!onIce()||!returning&&onIce()&&!player.watch.finished)return;
  if(!canRestTogether()){
    if($('rest').open)$('watch-brief').textContent='Gather everyone at a clear camp first.';
    else notify('Return to the quay camp to sail back.');
    return;
  }
  if($('rest').open)$('rest').close();
  const w=player.watch;
  if(!returning)player.watch=readWatch({night:w.finished?w.night%30+1:w.night,blessing:Number($('blessing').value)});
  else if(!w.finished)w.marks=0;
  const destination=returning?'beacon':'dial';
  player.checkpoint=returning?'hornbach':'quay';
  travelTo(destination);
  if(returning)Object.assign(player,checkpointPoint('hornbach'));
  restAtWatchfire();
  if(coopStarted){
    coop.send({kind:'travel',zone:destination,landing:player.checkpoint});
    sendWorld();coop.send({kind:'rest'});
  }
  if(!returning){
    if(player.watch.night===1){
      display('dispatch');
      showLine('The Hornbach watch',words.watch);
    }else notify(brief(player.watch),7);
  }
}
$('camp-jump').onclick=()=>$('watch-menu').scrollIntoView({block:'start'});
$('embark').onclick=()=>departWatch(false);
$('ashore').onclick=()=>departWatch(true);
function watchVictory(){
  fires.length=0;
  sound.play('save');
  if(player.watch.night===30){
    for(const id of ['rest','options','character','hero-sheet','chart','coop'])if($(id).open)$(id).close();
    player.venom=0;shots.clear();player.action=null;
    display('dispatch');sound.state('rest');
    showLine('The last crossing',words.last,'Return to the watch');
  }else notify('The convoy is through. Take the bounty and rest at the East Stair.',6);
}
function sealOrder(hero,peer){
  if(!onIce()||isGuest())return;
  const w=player.watch;
  if(!breakSeal(w,hero,encounters)){
    if(peer)coop.send({kind:'guarded'},peer);
    else notify('Defeat the guards of this seal first.');
    return;
  }
  const p=plan(w);
  if(w.marks===15)learnArt('fire');
  populate(encounters,w,1+readyTeammates().length);
  notify(w.marks===15?'Four seals broken · Cinderwake learned':p.unlocked?'The keeper waits at the central dial.':'The seal breaks. Follow the next light.',4);
  sound.play('save');updateHud();
  if(coopStarted)sendWorld();
}
function lightFuse(x,y,delay=1.45,origin=null,powder=false,kind='fire'){
  if(fires.length>=36||!Number.isFinite(x+y))return;
  const life=delay+(kind==='venom'?2.2:cursed(0)?1.3:0);
  const from=origin&&Number.isFinite(origin.x+origin.y)?{x:origin.x,y:origin.y}:null;
  fires.push({x,y,left:life,life,delay,from,powder,kind,hit:new Set()});
  if(coopStarted&&!isGuest())coop.send({kind:'fuse',x,y,delay,from,element:kind});
}
function updateFires(dt){
  for(let i=fires.length-1;i>=0;i--){
    const f=fires[i],before=f.life-f.left;
    f.left-=dt;
    if(before+dt>=f.delay){
      if(before<f.delay){burst(f.kind==='venom'?'well':f.kind==='ice'?'rime':f.kind==='echo'?'judgment':'fire',f.x,f.y-18,.48);sound.play(f.kind==='fire'?'blast':'spell');
        if(f.powder&&!isGuest())for(const e of encounters.values()){
          if(liveEnemy(e)&&distance(e,f)<=86)strikeEnemy(e,115,f,true);
        }
      }
      if(!isGuest())for(const h of [player,...readyTeammates()]){
        if(f.hit.has(h.id)||h.hp===0||h.alive===false||distance(f,h)>86)continue;
        f.hit.add(h.id);
        if(h===player){if(f.kind==='venom')hexHit(f);else hurtPlayer(enemyDamage(21),f);}
        else coop.send({kind:f.kind==='venom'?'hex-hit':'scorch',x:f.x,y:f.y},h.id);
      }
    }
    if(f.left<=0)fires.splice(i,1);
  }
}
function drawFires(){
  for(const f of fires){
    const progress=(f.life-f.left)/f.delay;
    if(f.from&&progress<1){
      const t=clamp(progress/.86,0,1);
      const x=f.from.x+(f.x-f.from.x)*t;
      const y=f.from.y+(f.y-f.from.y)*t-93*(1-t)-316*t*(1-t);
      paintEffect('fire',x,y,62,now*5,1);
    }
    ctx.save();ctx.translate(f.x,f.y);
    const color={ice:'#17bcff',venom:'#8dc82a',echo:'#9b46fa',fire:'#cd2815'}[f.kind];
    ctx.fillStyle=color+(progress>=1?'83':'40');
    ctx.beginPath();ctx.arc(0,0,86,0,2*Math.PI);ctx.fill();
    ctx.strokeStyle=({ice:'#c5ffff',venom:'#e4ff85',echo:'#f5cdff'})[f.kind]??'#ffd999';ctx.lineWidth=3;
    ctx.beginPath();ctx.arc(0,0,86,-Math.PI/2,2*Math.PI*Math.min(1,progress)-Math.PI/2);ctx.stroke();
    ctx.restore();
    paintEffect(progress>=1?(f.kind==='venom'?'well':'impact'):'marker',f.x,f.y,progress>=1?182:45+progress*45,now*2,.94);
  }
}

let endingPages=[];
function endStory(){
  if(state!=='play')return;
  for(const id of ['rest','options','character','hero-sheet','chart','coop'])if($(id).open)$(id).close();
  shots.clear();player.action=null;player.venom=0;$('notice').textContent='';
  display('dispatch');sound.state('rest');
  endingPages=epilogue(player);
  readEnding();
}
function readEnding(){
  const [title,words]=endingPages.shift();
  showLine(title,words,endingPages.length?'Continue':'Return to the ice');
}
function signal(hero,stage){
  if(!canSignal(player,hero,stage))return;
  if(stage===2){
    if(!encounters.has(herald)){
      summon(encounters,1+readyTeammates().length);
      narrate('bell');notify('Bellwether · “You called for your company, little soldier. Shall I call them back?”',5);
      sound.play('alert');updateHud();if(coopStarted)sendWorld();
      return;
    }
    if(lastStand(encounters))return;
  }
  player.relay=stage+1;
  if(stage===2){player.checkpoint='hornbach';player.fire=true;}
  notify(steps[stage].result+(cleared(player)?' Hornbach Signal is open.':''),7);sound.play('save');updateHud();restSave();
  if(coopStarted)sendWorld();
  if(stage===2)endStory();
}
function interaction() {
  if(nearestDrop(player))return 'drop';
  if(onIce()&&nearbySeal(player.watch,player)>=0)return 'seal';
  if(!lastStand(encounters)&&canSignal(player,player,player.relay))return 'signal';
  if(zone.next&&player.run.complete&&distance(player,zone.next)<76)return 'deeper';
  if(!onIce()&&distance(player,zone.gate)<76)return 'gate';
  if(nearbyCache(player))return 'cache';
  if(!player.relic&&player.zone==='watchfire'&&distance(player,relicSupply)<(player.scavenged?70:59))return 'relic';
  if(campAt(player,player,84)) return 'watchfire';
  if(player.zone==='watchfire'&&!player.scavenged && distance(player,startPoint)<68) return 'dispatch';
  if(nearestDrop(player)) return 'drop';
  return null;
}
function interact() {
  if (state!=='play'||$('rest').open||$('options').open) return;
  const kind=interaction();
  if(kind==='seal'){if(isGuest())coop.send({kind:'seal'});else sealOrder(player);return;}
  if(kind==='signal'){
    if(isGuest())coop.send({kind:'signal',stage:player.relay});
    else signal(player,player.relay);
    return;
  }
  if(kind==='gate'||kind==='deeper'){crossGate(kind==='deeper');return;}
  if(kind==='cache'){if(isGuest())coop.send({kind:'cache'});else claimCache(nearbyCache(player));return;}
  if(kind==='watchfire'){
    if(watchfireOccupied()){notify('Defeat or draw away enemies before resting.');return;}
    clearInputs();
    restLabels();
    $('rest').showModal();
    sound.state('rest');
  }
  if(kind==='dispatch'){
    if(isGuest()){coop.send({kind:'dispatch-request'});return;}
    recoverDispatch();
  }
  if(kind==='relic'){
    player.relic=true;player.charges=relicCharges;restSave();
    notify('Sylithia’s field reliquary · 1 heal · Press H',4);
    updateHud();sound.play('save');
  }
  if(kind==='drop'){
    const drop=nearestDrop(player);
    if(!drop)return;
    if(isGuest()){coop.send({kind:'loot',id:drop.id});return;}
    giveLoot(claimDrop(drop));
  }
}
function giveLoot(loot){
  if(!loot)return;
  if(loot.log)narrate('log');
  if(loot.dispatch)narrate('orders');
  const renown=Number.isInteger(loot.renown)?clamp(loot.renown,0,48):0;
  player.renown=Math.min(9999,player.renown+renown);
  const item=loot.item;
  let found='';
  const category=Object.hasOwn(kit,item)?'weapons':Object.hasOwn(protection,item)?'armor':Object.hasOwn(powerNames,item)?'powers':null;
  if(category){
    const owned=player.inventory[category];
    if(!owned.includes(item)){owned.push(item);found=itemName(item);}
  }
  if(item==='lance'&&!player.inventory.powers.includes('well')){learnArt('well');found=[found,powerNames.well].filter(Boolean).join(' + ');}
  if(category==='powers')syncArts(player);
  const message=[renown?renown+' renown':'',found].filter(Boolean).join(' · ');
  if(message){sound.play('panel');notify('Recovered '+message);updateHud();restSave();}
}
function recoverDispatch(announce=true,claimant){
  if(player.scavenged)return;
  player.scavenged=true;
  if(claimant)coop.send({kind:'loot-granted',loot:{renown:0,item:'heavy',dispatch:true}},claimant);
  else giveLoot({renown:0,item:'heavy'});
  restSave();
  if(coopStarted)coop.send({kind:'dispatch'});
  if(!announce){notify('Company dispatch recovered');updateHud();return;}
  display('dispatch');
  showLine('Dispatch to Hornbach',words.orders);
}
function canAct(){
  return state==='play'&&!['rest','options','character','hero-sheet','chart','coop'].some(id=>$(id).open);
}
function changePower(step){
  turnArt(player,step);updateHud();notify(grades[player.powerTier]+' · '+powerNames[player.spell]);
}
function learnArt(id){
  if(!player.inventory.powers.includes(id)){
    player.inventory.powers.push(id);syncArts(player);restSave();
    notify('Learned '+powerNames[id]+' · Equip at camp',4);
  }
}
function artEffect(hero,id,ambush=hero.veilKind==='shadow'&&hero.veil>0){
  const profile=profiles[id];
  if(profile){
    const {visual,shape,spread,count,power,ahead=0,radius}=profile;
    const x=hero.x+ahead*hero.dx,y=hero.y+ahead*hero.dy,angle=Math.atan2(hero.dy,hero.dx);
    burst(visual,x,y-(shape==='cut'?68:32),.4,shape==='cut'||shape==='arrows'?angle:0);
    sound.play(shape==='aid'?'spell':visual==='fire'?'blast':'shatter');
    if(isGuest()||shape==='aid')return;
    if(count){
      const step=spread/(spread===Math.PI*2?count:Math.max(1,count-1));
      for(let i=0;i<count;i++){
        const a=angle+(i-(count-1)/2)*step;
        fireShot({...hero,dx:Math.cos(a),dy:Math.sin(a)},shape==='arrows'?'skillBolt':'lance',0,power);
      }
      return;
    }
    const scale=profile.tough?18+hero.stats.Vitality*5:profile.swift?18+hero.stats.Speed*5:
      shape==='cut'?18+hero.field.melee:hero.field.spellDamage;
    for(const e of encounters.values()){
      if(!liveEnemy(e)||Math.hypot(e.x-x,e.y-y)>radius)continue;
      if(profile.arc!==undefined&&!inArc(hero,e,radius,profile.arc))continue;
      strikeEnemy(e,scale*power*(profile.ambush&&ambush?2:1),{x,y,art:true,owner:hero.id},profile.stagger);
      if(profile.pull&&e.hp>0){e.recoilX=(x-e.x)*7;e.recoilY=(y-e.y)*7;}
    }
    return;
  }
  const distanceAhead=id==='fire'?154:id==='well'?116:id==='sundering'?110:0;
  const x=hero.x+distanceAhead*hero.dx,y=hero.y+distanceAhead*hero.dy;
  const visual=({brace:'mercy',spiral:'rime',star:'fan',sundering:'rupture',tempest:'dawn'})[id]??id;
  burst(visual,x,y-18,id==='rush'?.28:.54,id==='rush'?Math.atan2(hero.dy,hero.dx):0);
  if(id==='dawn'||id==='fire')sound.play('blast');
  else if(id!=='mercy')sound.play('shatter');
  if(isGuest())return;
  if(id==='brace')return;
  if(id==='star'||id==='tempest'){
    const ring=id==='tempest',angle=Math.atan2(hero.dy,hero.dx);
    for(let i=0;i<(ring?16:5);i++){
      const a=angle+(ring?i*Math.PI/8:(i-2)*.15);
      fireShot({...hero,dx:Math.cos(a),dy:Math.sin(a)},ring?'skillBolt':'lance',ring?5:3,ring?2.35:1);
    }
    return;
  }
  if(id==='fan'){
    const angle=Math.atan2(hero.dy,hero.dx);
    for(const a of [angle-.29,angle,angle+.29])fireShot({...hero,dx:Math.cos(a),dy:Math.sin(a)},'skillBolt',1,1.18);
    return;
  }
  if(id==='mercy')return;
  const radius={spiral:139,sundering:180,rush:110,rime:119,well:157,rupture:184,fire:140,dawn:290}[id];
  const factor={spiral:.8,sundering:2.55,rush:.93,rime:.9,well:1.3,rupture:1.84,fire:2.12,dawn:3.5}[id];
  for(const e of [...encounters.values()]){
    if(!liveEnemy(e)||Math.hypot(e.x-x,e.y-y)>radius)continue;
    if(id==='sundering'&&!inArc(hero,e,290,.16))continue;
    if(id==='rush'&&!inArc(hero,e,110,.08))continue;
    strikeEnemy(e,hero.field.spellDamage*factor+(id==='spiral'?hero.field.melee*1.5:id==='rush'||id==='sundering'?hero.field.melee:0),{x,y,art:true,owner:hero.id},id==='sundering'||id==='rupture'||id==='dawn');
    if(id==='well'&&e.hp>0){e.recoilX=(x-e.x)*7;e.recoilY=(y-e.y)*7;}
    if(id==='dawn')burst('judgment',e.x,e.y-45,.42);
  }
}
function castArt(hero,id,ambush=false){
  if(id==='brace'){
    hero.veilKind='ward';hero.veil=6;hero.wardPower=1;
    hero.stamina=Math.min(hero.field.stamina,hero.stamina+30);
  }
  if(id==='tempest')hero.stamina=hero.field.stamina;
  if(id==='mercy'){
    hero.hp=Math.min(hero.field.health,hero.hp+38);hero.venom=hero.venomTick=0;
    hero.veilKind='ward';hero.veil=5;hero.wardPower=3;
  }
  if(id==='rime')hero.stamina=Math.min(hero.field.stamina,hero.stamina+22);
  artEffect(hero,id,ambush);
  const p=profiles[id];
  if(p){
    if(p.heal)hero.hp=Math.min(hero.field.health,hero.hp+p.heal);
    if(p.stamina)hero.stamina=Math.min(hero.field.stamina,hero.stamina+p.stamina);
    if(p.purge)hero.venom=hero.venomTick=0;
    if(p.reveal)hero.reveal=Math.max(hero.reveal,p.reveal);
    if(p.rally)hero.rally=Math.max(hero.rally,p.rally);
    if(p.ward||p.hide){
      hero.veilKind=p.hide?'shadow':'ward';hero.veil=p.hide||p.ward;hero.wardPower=techniques[id][0];
    }
  }
  if(coopStarted)coop.send({kind:'technique',id});
}
let comboUntil=0,comboStep=0,comboWeapon='';
function resetCombo(){comboStep=comboUntil=0;comboWeapon='';}
function nextBeat(){
  return beat(player.weapon,comboWeapon===player.weapon&&now<comboUntil?comboStep:0,player.rank);
}
function pressAttack(pointer){
  if(!canAct())return;
  const prior=player.action;
  action('attack');
  if(bufferedAction?.kind==='attack'&&!kit[player.weapon].ranged)bufferedAction.pointer=pointer;
  if(!prior&&player.action?.kind==='attack'&&!kit[player.weapon].ranged){
    attackHold=pointer;player.action.holding=true;player.action.held=0;
  }
}
function releaseAttack(pointer){
  if(bufferedAction?.pointer===pointer)delete bufferedAction.pointer;
  if(attackHold!==pointer)return;
  attackHold=null;
  const attack=player.action;
  if(!attack?.holding)return;
  attack.holding=false;
  if(attack.held>=.42&&player.stamina>=14){player.stamina-=14;attack.charged=true;}
}
function action(kind) {
  if(!canAct())return;
  if(kind==='bash'&&player.weapon!=='crossbow')return;
  if(kind==='cast'&&!player.spell){notify('This hero has no power equipped.');return;}
  if(kind==='cast'&&player.focus<focusCost(player.spell,player.powerTier)){notify('Requires '+focusCost(player.spell,player.powerTier)+' focus · Land '+(blessed(2)?2:3)+' strikes to restore one.');return;}
  if(kind==='heal'&&(!player.relic||!player.charges||player.hp>=maxHealth())){
    notify(!player.relic?'Recover Sylithia’s reliquary to heal.':!player.charges?(blessed(0)?'Land two strikes to refill the reliquary.':'Heal is empty · Land four basic strikes to refill it.'):'Health is full.');
    return;
  }
  if(player.action||player.hurt>.11||player.block>0){
    if(['attack','bash','cast','dodge','heal'].includes(kind))bufferedAction={kind,expires:now+Math.max(.32,(player.action?.beat?.link??0)+.08)};
    return;
  }
  if(kind==='heal'){
    player.charges--;player.relicHits=0;player.hp=Math.min(maxHealth(),player.hp+relicHealing);
    burst('ward',player.x,player.y-44,.55);sound.play('save');updateHud();return;
  }
  if(kind==='crouch' && !player.action) { player.crouch=!player.crouch;updateHud();return; }
  if(player.guard&&kind!=='dodge'){return;}
  const strike=kind==='attack'||kind==='bash';
  const blade=kind==='bash'?crossbowBash:nextBeat();
  if((strike&&player.stamina<blade.cost)||(kind==='dodge'&&player.stamina<player.field.dodgeCost)){
    return;
  }
  if(strike){
    player.stamina-=blade.cost;
    const heading=direction(player);
    player.action={kind,t:0,heading,beat:blade,step:blade.step??0,approach:player.sprint&&!blade.ranged};
    if(kind==='bash')resetCombo();
  }
  if(kind==='dodge'&&player.stamina>=player.field.dodgeCost){
    player.stamina-=player.field.dodgeCost;
    player.crouch=false;
    const heading=direction(player);
    const {dx:x,dy:y}=player;
    player.guard=false;
    player.action={kind,t:0,heading,x,y};
    sound.play('dodge');
  }
  if(kind==='cast'&&player.spell&&player.focus>0){
    player.focus-=focusCost(player.spell,player.powerTier);
    player.action={kind,t:0,trigger:false,spell:player.spell,tier:player.powerTier,heading:direction(player)};
    sound.play('spell');
  }
}
function recoil(who,source,duration,strength){
  const distance=Math.hypot(who.x-source.x,who.y-source.y)||1;
  who.recoilX=(who.x-source.x)/distance*strength;
  who.recoilY=(who.y-source.y)/distance*strength;
  who.hurt=duration;
}
function applyRecoil(who,dt){
  if(who.hurt<=0)return;
  move(who,who.recoilX*dt,who.recoilY*dt);
  who.recoilX*=Math.exp(-11*dt);
  who.recoilY*=Math.exp(-11*dt);
  who.hurt=Math.max(0,who.hurt-dt);
}
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
const jolt={start:-1,x:0,y:0};
function impact(from,to,power){
  if(reducedMotion.matches||distance(player,to)>450)return;
  const angle=Math.atan2(to.y-from.y,to.x-from.x);
  Object.assign(jolt,{start:now,x:Math.cos(angle)*power,y:Math.sin(angle)*power});
}
function strikeEnemy(scout,amount,source,charged=false,finisher=false){
  const beforeHP=scout.hp;
  if(scout.hp<=0) return;
  const linked=scout.openUntil>now&&(source.art||['lance','skillBolt'].includes(source.kind));
  const counter=exposed(scout)||linked;
  if(linked)scout.openUntil=0;
  if(counter){
    amount*=1.35;
    burst('judgment',scout.x,scout.y-70,.25);
  }
  scout.hp=Math.max(0,scout.hp-Math.max(1,Math.round(amount*(1-(scout.defense??0)))));
  if(finisher&&scout.hp>0)scout.openUntil=now+1.25;
  const kind=linked?'link':finisher&&scout.hp?'break':counter?'counter':'';
  const owner=source.owner??source.id;
  const loss=beforeHP-scout.hp;
  if(distance(player,scout)<880){
    contact({x:scout.x,y:scout.y},loss,kind,now,owner===player.id&&owner!=null);
  }
  if(coopStarted&&!isGuest())coop.send({kind:'contact',id:scout.id,owner,loss,tag:kind});
  const boss=warden(scout)||scout.id===herald||scout.id==='keeper-0';
  if(scout.id==='keeper-0'&&scout.hp>0&&scout.hp<=scout.maxHP/2&&!scout.enraged){
    scout.enraged=true;
    lightFuse(scout.x,scout.y);
    for(const h of [player,...readyTeammates()])if(h.hp!==0&&h.alive!==false)lightFuse(h.x,h.y);
    notify('The dial fractures · Leave the marked ice',3);
  }
  if(scout.id===herald&&scout.hp<=scout.maxHP/2&&!scout.enraged){
    scout.enraged=true;
    summon(encounters,1+readyTeammates().length,true);
    notify('The second bell · Stalkers on the southern ice',4);
    sound.play('alert');
  }
  if(!boss||!scout.hp||charged||counter)recoil(scout,source,charged?.49:.36,boss?70:charged?376:235);
  if(!boss||!scout.hp||charged||counter){scout.vx=scout.vy=0;scout.swing=-1;scout.recover=counter?.54:.14;}
  scout.alert=scout.hp>0;
  if(!scout.hp){
    scout.drop=true;scout.loot=zone.groups?driftLoot(scout,player.run.depth):scout.id==='western-0'?{renown:7,item:'ward'}:rollLoot(scout);
    if(zone.mission?.mode==='hunt'&&!boss){
      const post=zone.caches.find(c=>c.captain===scout.id);
      if(post&&!player.cacheClaims.includes(post.id)){
        player.cacheClaims.push(post.id);
        scout.loot.renown+=4;
        scout.loot.item??=post.item;
        if(marks(player)===zone.mission.quota)scaleEncounters();
        restSave();updateHud();if(coopStarted)sendWorld();
      }
    }
    if(zone.groups&&boss){
      player.run.complete=true;
      notify('Warden slain · East arch to Hornbach or southeast shrine to deeper ice',6);
      restSave();updateHud();if(coopStarted)sendWorld();
    }
    scout.dead=.31;scout.recover=0;
    if(isFinalist(scout)&&!lastStand(encounters))notify('The bell falls silent. Send the signal at the northwest arch.',6);
    if(cursed(2))lightFuse(scout.x,scout.y,1);
    if(onIce()&&!isGuest()&&completeWatch(player.watch,scout,encounters)){
      player.checkpoint='stair';player.fire=true;
      restSave();watchVictory();if(coopStarted)sendWorld();
    }
    const all=[...encounters.values()];
    const won=!isGuest()&&finishHunt(player,scout,all);
    const advanced=!isGuest()&&clearedGroup(player,scout,all);
    if(advanced&&scout.id.startsWith('southern-'))learnArt('rime');
    if(won){
      notify('Hunt complete · Collect the bounty from the fallen target.',6);
      restSave();updateHud();if(coopStarted)sendWorld();
    }else if(advanced){
      notify(scout.id.startsWith('southern-')?'Southern patrol · Rimecut Reversal learned':player.zone==='beacon'?(player.relay?'The seal has broken. Fit the lens at the relay.':'The seal has broken. Search the southern tent.'):player.scavenged?'Pass secured · Last Watchfire open':'Patrol defeated · Recover the dispatch',4);
      restSave();updateHud();if(coopStarted)sendWorld();
    }
  }
  const direction=Math.atan2(scout.y-source.y,scout.x-source.x);
  burst('impact',scout.x-Math.cos(direction)*17,scout.y-50-Math.sin(direction)*17,.25,direction);
  impact(source,scout,linked?8:charged?6:scout.hp?2:4);
  if(linked)sound.play('shatter',1,true);
  if(!coopStarted)hitPause=Math.max(hitPause,linked?.081:charged?.065:.029);
  sound.play(scout.hp?'hit':'shatter');
}
function enemyDamage(base){return zone.groups?Math.min(150,Math.round(base*(1+.12*(player.run.depth-1)))):base;}
function hexHit(source){
  if(hurtPlayer(enemyDamage(11),source))player.venom=Math.max(player.venom,cursed(1)?10:5);
}
function hurtPlayer(amount,source,pierce=false){
  if(!pierce&&(player.action?.spell==='rush'||profiles[player.action?.spell]?.dash)&&!player.action.trigger)return;
  if(!pierce&&player.action?.kind==='dodge'&&player.action.t<player.field.dodgeWindow){
    if(!player.action.evaded&&player.action.t<.13){
      player.action.evaded=true;
      player.stamina=Math.min(player.field.stamina,player.stamina+Math.ceil(player.field.dodgeCost*.5));
      contact({x:player.x,y:player.y},0,'evade',now);
      burst('absorb',player.x,player.y-48,.19);
      sound.play('panel');
    }
    return;
  }
  const result=pierce?{cost:0,blocked:false,broken:false}:resolveGuard(player,source,amount);
  player.stamina-=result.cost;
  if(result.blocked){
    const perfect=now-player.guardStart<.15;
    if(perfect){
      player.stamina+=result.cost;
      player.guardStart=-1;
      player.focus=Math.min(player.field.focus,player.focus+1);
      if(player.focus===player.field.focus)player.focusHits=0;
      contact({x:player.x,y:player.y},0,'perfect',now);
      burst('impact',player.x+player.dx*33,player.y-58+player.dy*33,.28);
    }
    impact(source,player,perfect?3:1.5);
    player.block=perfect?.08:.23;
    recoil(player,source,perfect?.05:.13,perfect?24:91);
    burst('absorb',player.x+player.dx*22,player.y-57+player.dy*22,.23);
    sound.play('block');
    if(!coopStarted)hitPause=.043;
    updateHud();
    return;
  }
  if(result.broken){player.guard=false;notify('Guard broken');}
  if(!pierce&&player.veil>0&&player.veilKind==='ward') { player.veil=0; amount=Math.ceil(amount*(.25-.04*(player.wardPower??0)));burst('absorb',player.x,player.y-40,.40); }
  player.hp=Math.max(0,player.hp-amount);
  if(!pierce){impact(source,player,7);contact({x:player.x,y:player.y},amount,'hurt',now);}
  recoil(player,source,result.broken?.49:.36,209);
  player.action=null;resetCombo();attackHold=null;
  player.vx=player.vy=0;
  burst('impact',player.x,player.y-52,.25);
  if(!coopStarted)hitPause=.053;
  sound.play('hurt');
  updateHud();
  if (!player.hp) {
    player.renown=0;
    restSave({zone:checkpointZone(player.checkpoint)});
    for(const id of ['hero-sheet','character','chart','rest','options']) if($(id).open)$(id).close();
    display('death');
    const checkpoint=camps[player.checkpoint].name;
    const retreat=coopStarted&&checkpointZone(player.checkpoint)!==player.zone?' The party will return with you.':'';
    showLine('The ice claims another','Return to '+checkpoint+'. All unspent renown is lost.'+retreat,'Rise again');
    if(isGuest())coop.send({kind:'state',hero:playerSnapshot()});
    sound.state('crossing');
  }
  return true;
}
function updateAction(dt){
  const current=player.action;
  if(!current) return;
  const bash=current.kind==='bash';
  const timing=current.beat;
  const blade=bash?crossbowBash:current.kind==='attack'?{...kit[player.weapon],...timing}:kit[player.weapon];
  if(current.holding){
    current.held+=dt;current.t=Math.min(blade.windup*.73,current.t+dt);return;
  }
  const before=current.t;
  current.t+=dt;
  if(current.kind==='dodge') {
    // A fast departure followed by a planted recovery, independent of frame rate.
    const glide=t=>1-Math.pow(1-clamp(t/.235,0,1),1.68);
    const stride=130*player.field.pace*(glide(current.t)-glide(before));
    move(player,current.x*stride,current.y*stride);
    if(current.t>.295) player.action=null;
  } else if(current.kind==='attack'||bash){
    if(!blade.ranged&&!bash){
      const from=blade.windup*.38,to=blade.windup+.055;
      const drive=t=>{const p=clamp((t-from)/(to-from),0,1);return p*p*(3-2*p);};
      const step=drive(current.t)-drive(before);
      if(step>0){
        // Preserve the facing and striking distance when chaining against a planted boss.
        let amount=step*(blade.travel+(current.approach?42:0))*(current.charged?1.34:1);
        for(const e of encounters.values()){
          if(!liveEnemy(e))continue;
          const dx=e.x-player.x,dy=e.y-player.y,along=dx*player.dx+dy*player.dy;
          if(along>0&&along<amount+35&&Math.abs(dx*player.dy-dy*player.dx)<30)
            amount=Math.min(amount,Math.max(0,along-35));
        }
        move(player,player.dx*amount,player.dy*amount);
      }
    }
    if (crossesContact(before,current.t,blade.windup)) {
      if(player.veilKind==='shadow')player.veil=0;
      if(!bash){
        comboWeapon=player.weapon;comboStep=blade.final?0:blade.step+1;comboUntil=now+.74;
        sound.play(player.weapon,blade.step,blade.final||current.charged);
      }else sound.play('strike');
      const angle=Math.atan2(player.dy,player.dx);
      if(blade.ranged){
        if(isGuest())coop.send({kind:'bolt',step:blade.step,dx:player.dx,dy:player.dy});
        else fireShot(player,'bolt',0,blade.mult,blade.final);
      }else{
        const effect=current.charged&&player.weapon==='sword'?'heavy':player.weapon;
        if(!bash)burst(effect,player.x+player.dx*51,player.y-78+player.dy*51,current.charged||blade.final?.32:.185,angle+(blade.step%2?-.48:.29));
        if(coopStarted){
          if(!bash)coop.send({kind:'effect',effect,angle});
          if(isGuest())coop.send({kind:'strike',charged:current.charged===true,bash,step:blade.step,dx:player.dx,dy:player.dy});
        }
        if(!isGuest()&&hitFrom(player,current.charged,blade))recoverOnStrike();
      }
    }
    const cancel=bufferedAction?.kind==='dodge'&&!current.charged?blade.windup+(player.weapon==='heavy'?.15:.065):blade.final&&bufferedAction?.kind==='cast'?blade.windup+.075:(blade.link??blade.end)+(current.charged?.065:0);
    const linked=bufferedAction&&bufferedAction.expires>=now&&current.t>=cancel;
    if(linked||current.t>=blade.end+(current.charged?.1:0))player.action=null;
  } else {
    const dash=profiles[current.spell]?.dash;
    if((current.spell==='rush'||dash)&&before<castTiming.windup){
      const stride=(dash?dash/castTiming.windup:585)*(Math.min(current.t,castTiming.windup)-before);
      move(player,player.dx*stride,player.dy*stride);
    }
    if(current.t>=castTiming.windup&&!current.trigger){
      current.trigger=true;
      const {spell,tier}=current,duration=player.field.duration*(1+.25*tier);
      announceArt(player,wardrobe,powerNames[spell],grades[tier],now);
      const ambush=player.veil>0&&player.veilKind==='shadow';
      if(ambush&&(spell==='lance'||spell==='quarrel'||techniques[spell]&&profiles[spell]?.shape!=='aid'&&!['brace','mercy'].includes(spell)))player.veil=0;
      if(techniques[spell])castArt(player,spell,ambush);
      else if(spell==='quarrel'){
        if(isGuest())coop.send({kind:'cast-quarrel',tier});
        else fireShot(player,'skillBolt',tier,1.9);
      }else if(spell==='lance'){
        if(isGuest())coop.send({kind:'cast-lance',tier});
        else fireShot(player,'lance',tier);
      }else if(spell==='orb'){
        player.reveal=11*duration;
      }else if(spell==='rally'){
        player.rally=7*duration;
      }else{
        player.veilKind=spell;player.veil=(spell==='ward'?8:4.5)*duration;player.wardPower=tier;
      }
      if(!techniques[spell]&&spell!=='lance'&&spell!=='quarrel'){
        const effect=spell==='rally'?'ward':spell;
        burst(effect,player.x,player.y-42,.63);
        if(coopStarted)coop.send({kind:'effect',effect,angle:0});
      }
      if((spell==='shadow'||profiles[spell]?.hide)&&!isGuest()&&!readyTeammates().length){
        for(const enemy of encounters.values()){
          if(!enemy.alert)continue;
          enemy.alert=false;enemy.swing=-1;enemy.recover=.4;
        }
      }
    }
    if(current.t>=castTiming.end||current.trigger&&bufferedAction&&current.t>=castTiming.windup+.07)player.action=null;
  }
}
function fireShot(source,kind,tier=0,factor=1,finisher=false){
  if(shots.size>=32)return;
  const angle=Math.atan2(source.dy,source.dx);
  const arrow=kind==='bolt'||kind==='skillBolt';
  const shot={finisher,id:++shotSequence,x:source.x+Math.cos(angle)*32,y:source.y+Math.sin(angle)*32,angle,kind,owner:source.id,left:kind==='bolt'?345:kind==='hex'?455:lanceReach,damage:factor*(arrow?kit.crossbow.damage+source.field.ranged+tier*3:kind==='hex'?11:source.field.spellDamage+6*tier)};
  shots.set(shot.id,shot);
  if(coopStarted)coop.send({kind:'lance',shot});
}
function updateLances(dt){
  for(const shot of shots.values()){
    const advance=Math.min(shot.left,((shot.kind==='bolt'||shot.kind==='skillBolt')?600:shot.kind==='hex'?325:470)*dt);
    const dx=Math.cos(shot.angle),dy=Math.sin(shot.angle);
    const x=shot.x+dx*advance,y=shot.y+dy*advance;
    if(!isGuest()){
      let target=null,earliest=Infinity;
      const victims=shot.kind==='hex'?[player,...readyTeammates()]:encounters.values();
      for(const enemy of victims){
        if(shot.kind==='hex'?(enemy===player?!player.hp:!enemy.alive):!liveEnemy(enemy))continue;
        const u=clamp((enemy.x-shot.x)*dx+(enemy.y-shot.y)*dy,0,advance);
        if(u<earliest&&Math.hypot(shot.x+dx*u-enemy.x,shot.y+dy*u-enemy.y)<32){target=enemy;earliest=u;}
      }
      if(target){
        if(shot.kind==='hex'){
          if(target===player)hexHit(shot);
          else coop.send({kind:'hex-hit',x:shot.x,y:shot.y},target.id);
        }else{
          strikeEnemy(target,shot.damage,shot,shot.finisher,shot.finisher);
          if(shot.kind==='bolt'){
            if(shot.owner===player.id)recoverOnStrike();
            else if(coopStarted)coop.send({kind:'basic-landed'},shot.owner);
          }
        }
        burst('absorb',target.x,target.y-46,.29,shot.angle);
        if(coopStarted)coop.send({kind:'lance-end',id:shot.id,x:target.x,y:target.y});
        shots.delete(shot.id);
        continue;
      }
      if(insideWall(x,y)){shots.delete(shot.id);if(coopStarted)coop.send({kind:'lance-end',id:shot.id});continue;}
    }
    shot.x=x;shot.y=y;shot.left-=advance;
    if(shot.left<=0)shots.delete(shot.id);
  }
}
function burst(kind,x,y,length,angle=0){
  if(effects.length>=24) effects.shift();
  effects.push({kind,x,y,angle,life:length,max:length});
}
function hitFrom(who,charged=false,blade=kit[who.weapon]){
  let landed=false;
  for(const enemy of encounters.values()){
    if(liveEnemy(enemy)&&inArc(who,enemy,blade.reach+(charged?16:0),blade.final&&who.weapon!=='dirk'?-.15:who.field.arc-.1)){
      strikeEnemy(enemy,(blade.damage+who.field.melee)*(charged?1.65:1)*(blade.mult??1),who,charged||blade.final,blade.final);landed=true;
      if(blade===crossbowBash&&coopStarted)coop.send({kind:'bash-impact',id:enemy.id});
    }
  }
  return landed;
}
function recoverOnStrike(){
  if(player.focus<player.field.focus&&++player.focusHits>=(blessed(2)?2:3)){
    player.focus++;player.focusHits=0;
  }
  if(player.relic&&!player.charges&&++player.relicHits>=(blessed(0)?2:4)){
    player.charges=1;player.relicHits=0;
  }
  updateHud();
}
function swingFlash(e,x,y,angle){
  const b=bossOf(e);
  const length=b?100:45;
  burst(b?.row===0?'impact':b?.row===1?'sword':'heavy',x+Math.cos(angle)*length,y-(b?85:38)+Math.sin(angle)*length,.24,angle);
}
function updateEnemy(scout,dt,targets) {
  applyRecoil(scout,dt);
  if (scout.hp<=0) {scout.dead=Math.max(0,scout.dead-dt);return;}
  let target=null,gap=Infinity;
  for(const candidate of targets){
    if(!scout.alert&&inRestArea(candidate.x,candidate.y))continue;
    const range=distance(candidate,scout);
    if(range<gap){target=candidate;gap=range;}
  }
  if(scout.alert&&target&&gap<40&&gap>.01&&target.action?.kind!=='dodge'){
    const separation=Math.min(40-gap,180*dt)/gap;
    move(scout,(scout.x-target.x)*separation,(scout.y-target.y)*separation);
  }
  if(target&&!scout.alert){
    const dot=(target.x-scout.x)*scout.dx+(target.y-scout.y)*scout.dy;
    const sight=(cursed(3)||activeMode(player)===1?1.5:1)*(target.crouch?94:['cinder','hexer'].includes(scout.type)?310:183)*target.field.sight;
    if(gap<58||(gap<sight&&dot>gap*.18)){
      scout.alert=true;
      if(activeMode(player)===0){
        for(const ally of encounters.values())if(liveEnemy(ally)&&groupOf(ally)===groupOf(scout))ally.alert=true;
      }
      if(distance(player,scout)<285)sound.play('alert');
    }
  }
  const boss=bossOf(scout);
  const caster=scout.type==='hexer'||scout.type==='cinder',attack=attackOf(scout);
  if(scout.alert&&gap>(caster?500:360)*(activeMode(player)===2?1.3:1))scout.alert=false;
  scout.recover=Math.max(0,scout.recover-dt);
  if(scout.swing>=0) {
    const before=scout.swing;
    scout.swing+=dt*(warden(scout)&&scout.hp<scout.maxHP*.45?1.18:1);
    if(!caster&&scout.swing>=attack.prepare&&scout.swing<attack.follow){
      const speed=scout.swing<attack.contact?(boss?.row===1?497:warden(scout)?182:scout.type==='bandit'?125:252):46;
      const step=Math.min(speed*dt,Math.max(0,gap-(warden(scout)?56:42)));
      move(scout,scout.dx*step,scout.dy*step);
    }
    if(boss&&!caster&&scout.swing<(boss.row===1?.19:.36)&&target&&gap>1){
      scout.dx=(target.x-scout.x)/gap;scout.dy=(target.y-scout.y)/gap;
    }
    if(crossesContact(before,scout.swing,attack.contact)){
      if(boss){
        invoke(scout,boss,fireShot,lightFuse);
        if(caster){sound.play('spell');return;}
      }
      if(caster){
        if(scout.type==='cinder'){
          lightFuse(scout.aimX,scout.aimY,bombStrike.fuse,scout);
          sound.play('spell');return;
        }
        fireShot(scout,'hex');
        if(cursed(4)){
          const angle=Math.atan2(scout.dy,scout.dx);
          for(const offset of [-.32,.32]){
            fireShot({...scout,dx:Math.cos(angle+offset),dy:Math.sin(angle+offset)},'hex');
          }
        }
        sound.play('spell');return;
      }
      const angle=Math.atan2(scout.dy,scout.dx);
      swingFlash(scout,scout.x,scout.y,angle);
      sound.play('strike');
      if(coopStarted)coop.send({kind:'enemy-swing',id:scout.id,angle});
      for(const victim of targets){
        if(!inArc(scout,victim,attack.reach,scout.type==='bandit'?.38:.59))continue;
        const damage=enemyDamage(warden(scout)?32:23);
        if(victim===player){if(player.hp>0)hurtPlayer(damage,scout);}
        else coop.send({kind:'hit',damage,x:scout.x,y:scout.y},victim.id);
      }
    }
    if(scout.swing>=attack.end){
      scout.swing=-1;scout.recover=attack.recover??(caster?.65:.20);
      if(target&&(caster||scout.type==='bandit'||boss?.row===1)){
        const side=boss?(scout.turn%2?1:-1):scout.index%2?-1:1;
        const back=gap<(caster?210:96)?152:0;
        const slip=boss?[0,320,308,87,45,415][boss.row]:122;
        scout.vx=-back*scout.dx-side*scout.dy*slip;
        scout.vy=-back*scout.dy+side*scout.dx*slip;
      }
    }
    return;
  }
  if(scout.hurt>0)return;
  if(scout.recover>0){
    const speed=Math.hypot(scout.vx,scout.vy);
    if(speed>2){
      move(scout,scout.vx*dt,scout.vy*dt);
      scout.walk+=speed*dt/91;
      const drag=Math.exp(-3*dt);scout.vx*=drag;scout.vy*=drag;
    }
    return;
  }
  if(scout.alert && target && gap<(boss?.range??(caster?350:scout.type==='bandit'?79:122)) && gap>1) {
    scout.dx=(target.x-scout.x)/gap;scout.dy=(target.y-scout.y)/gap;
    scout.turn=(scout.turn??0)+1;
    scout.aimX=target.x;scout.aimY=target.y;
    scout.vx=scout.vy=0;scout.swing=0;sound.play('alert');return;
  }
  const route=scout.route;
  const goal=scout.alert&&target ? target : {x:route[scout.patrol][0],y:route[scout.patrol][1]};
  const d=distance(scout,goal);
  if(d<8 && !scout.alert){scout.patrol=(scout.patrol+1)%route.length;return;}
  if(d<1) return;
  const rate=scout.alert?(boss?.speed??(cursed(3)||activeMode(player)===2?214:166)):(activeMode(player)===0?106:71);
  const damping=1-Math.exp(-10*dt);
  const flank=scout.alert&&target&&!caster&&scout.index&&d<260?(scout.index%2?-1:1)*.64*clamp((d-80)/74,0,1):0;
  const ux=(goal.x-scout.x)/d,uy=(goal.y-scout.y)/d;
  const advance=rate/Math.sqrt(1+flank*flank);
  scout.vx+=((ux-flank*uy)*advance-scout.vx)*damping;
  scout.vy+=((uy+flank*ux)*advance-scout.vy)*damping;
  const speed=Math.hypot(scout.vx,scout.vy);
  if(speed>1){scout.dx=scout.vx/speed;scout.dy=scout.vy/speed;}
  move(scout,scout.vx*dt,scout.vy*dt);
  scout.walk+=speed*dt/91;
}
function updateEnemies(dt){
  if(isGuest())return;
  const targets=readyTeammates().filter(hero=>!hero.hidden&&hero.alive);
  if(state==='play'&&player.hp>0&&(player.veil<=0||player.veilKind!=='shadow'))targets.push(player);
  const nearby=targets.includes(player)?targets:[player,...targets];
  for(const enemy of encounters.values()){
    if(liveEnemy(enemy)){
      if(player.zone!=='watchfire'&&!enemy.alert&&enemy.swing<0&&!enemy.hurt&&
         !nearby.some(hero=>Math.abs(hero.x-enemy.x)<740&&Math.abs(hero.y-enemy.y)<570))continue;
      updateEnemy(enemy,dt,targets);
    }
    else if(presentEnemy(enemy)&&enemy.dead>0){applyRecoil(enemy,dt);enemy.dead=Math.max(0,enemy.dead-dt);}
  }
}
function tick(dt){
  if(noticeUntil<=now) $('notice').textContent='';
  if(state==='waking'){
    wake+=dt;
    if(wake>=1.36){display('intro');showLine('',story[0]);}
  }
  if(state==='reveal'){
    wake+=dt;
    if(wake>.9){display('customization');openCharacter('new');}
  }
  if(state!=='play') return;
  if($('rest').open||$('options').open||$('character').open||$('hero-sheet').open||$('coop').open) {
    if($('rest').open||(coopStarted&&!isGuest()&&readyTeammates().length))updateEnemies(dt);
    if($('rest').open&&watchfireOccupied()){
      if($('character').open)$('character').close();
      if($('hero-sheet').open)$('hero-sheet').close();
      $('rest').close();notify('The watchfire is occupied.');
    }
    return;
  }
  if(hitPause>0){hitPause-=dt;return;}
  applyRecoil(player,dt);
  player.block=Math.max(0,player.block-dt);
  player.veil=Math.max(0,player.veil-dt);
  player.rally=Math.max(0,player.rally-dt);
  if(zone.hazard&&distance(player,zone.hazard)<zone.hazard.radius)player.venom=Math.max(player.venom,4);
  if(player.venom>0){
    player.venom=Math.max(0,player.venom-dt);player.venomTick+=dt;
    if(player.venomTick>=1){player.venomTick-=1;hurtPlayer(4,player,true);if(!player.hp)return;}
  }else player.venomTick=0;
  player.reveal=Math.max(0,player.reveal-dt);
  let x=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'))+stick.x;
  let y=Number(keys.has('KeyS')||keys.has('ArrowDown'))-Number(keys.has('KeyW')||keys.has('ArrowUp'))+stick.y;
  const n=Math.hypot(x,y);
  if(n>1){x/=n;y/=n;}
  const free=!player.action;
  const directed=n>.10&&player.action?.kind!=='dodge'&&player.hurt<=0&&player.block<=0;
  const guardHeld=mouseGuard||guardPointer!==null;
  const raised=player.guardHeld;
  player.guardHeld=guardHeld;
  player.guard=!player.action&&player.hurt<=0&&player.stamina>=12&&(mouseGuard||guardPointer!==null);
  const sprintHeld=keys.has('ShiftLeft')||keys.has('ShiftRight')||sprintPointer!==null;
  if(!raised&&guardHeld)player.guardStart=now;
  if(!sprintHeld)player.exhausted=false;
  player.sprint=directed&&free&&sprintHeld&&!player.guard&&!player.exhausted&&player.stamina>=8;
  if(player.sprint)player.crouch=false;
  if(directed&&free){player.dx=x/Math.min(n,1);player.dy=y/Math.min(n,1);}
  const momentum=1+Math.min(5,Math.max(0,player.rank-1))*.034;
  const pace=player.guard?102:player.crouch?94:player.sprint?402:179;
  const mobility=free?1:player.action?.kind==='cast'?.68:player.weapon==='crossbow'?.87:player.weapon==='heavy'?.29:player.weapon==='dirk'?.83:.62;
  const speed=directed?pace*player.field.pace*momentum*mobility:0;
  const response=1-Math.exp(-(directed?25:14)*dt);
  player.vx+=(x*speed-player.vx)*response;
  player.vy+=(y*speed-player.vy)*response;
  if(player.action?.kind==='dodge'||player.hurt>0||player.block>0)player.vx=player.vy=0;
  const fromX=player.x,fromY=player.y;
  move(player,player.vx*dt,player.vy*dt);
  const travel=Math.hypot(player.x-fromX,player.y-fromY);
  player.moving=travel>dt*13;
  if(player.moving){
    player.walk+=travel/(player.guard?68:player.crouch?85:player.sprint?146:116);
    player.step+=travel;
    if(player.step>=114){
      player.step%=114;
      if(!player.crouch&&!player.guard)sound.play(player.y>730?'snow':'step');
    }
  }
  player.staminaDelay=Math.max(0,player.staminaDelay-dt);
  if(player.sprint&&travel>dt*13){
    player.stamina=Math.max(0,player.stamina-20*dt);
    player.staminaDelay=.24;
    if(player.stamina<8){player.exhausted=true;player.sprint=false;}
  }
  if(!player.sprint&&!player.action&&!player.block&&player.hurt<=0&&!player.staminaDelay) player.stamina=Math.min(player.field.stamina,player.stamina+(player.guard?14:48)*(blessed(1)?1.55:1)*(player.rally>0?1.55:1)*dt);
  updateAction(dt);
  if(bufferedAction&&!player.action&&player.hurt<=.11&&!player.block){
    const {kind,expires,pointer}=bufferedAction;bufferedAction=null;
    if(now<=expires){
      if(directed){player.dx=x/Math.min(n,1);player.dy=y/Math.min(n,1);}
      if(pointer!==undefined)pressAttack(pointer);else action(kind);
    }
  }
  updateFires(dt);
  updateLances(dt);
  updateEnemies(dt);
  for(let i=effects.length-1;i>=0;i--){
    effects[i].life-=dt;
    if(effects[i].life<=0) effects.splice(i,1);
  }
  if(now>=nextHud){
    nextHud=now+.1;
    updateHud();
    const kind=interaction();
    $('interact').hidden=!kind;
    if(kind) $('interact').textContent={deeper:'Venture deeper',seal:'Break seal',signal:player.relay===2&&!encounters.has(herald)?'Challenge the Bellwether':relayTarget(player)?.label,watchfire:watchfireOccupied()?'Watchfire occupied':campAt(player,player)?.name,gate:'Travel to '+zones[zone.destination].name,cache:zone.groups?zone.mission.prompt:'Open supply cache',dispatch:'Recover dispatch',drop:'Loot remains',relic:'Recover Church reliquary'}[kind];
    sound.state([...encounters.values()].some(e=>warden(e)&&e.alert)||lastStand(encounters)||encounters.get('keeper-0')?.alert?'boss':threatened()?'battle':onIce()?'dial':'crossing');
  }
}

function direction(who) {
  if(Math.abs(who.dx)>Math.abs(who.dy)) return who.dx>0?1:3;
  return who.dy>0?0:2;
}
function poseSource(image,row,col,options={}) {
  const rows=options.rows??4;
  const w=image.width/4,h=image.height/rows;
  return [col*w,row*h,w,h];
}
function actorFrame(image,row,col,x,y,height,options={}) {
  const [left,top,w,h]=poseSource(image,row,col,options),width=height*w/h;
  ctx.save();
  ctx.translate(x,y);
  if(options.flip) ctx.scale(-1,1);
  if(options.twist) ctx.rotate(options.twist);
  ctx.globalAlpha=options.alpha??1;
  ctx.drawImage(image,left,top,w,h,-width/2,-height*.89,width,height);
  ctx.restore();
}
function drawPoses(x,y,height,first,second,fraction,options={}){
  const mix=clamp((fraction-.33)/.67,0,1);
  const blend=mix*mix*(3-2*mix);
  if(blend<=0||blend>=1){actorFrame(...(blend<=0?first:second),x,y,height,options);return;}
  const size=poseLayer.width;
  poseCtx.clearRect(0,0,size,size);
  // Accumulate weighted premultiplied pixels before compositing with the ice.
  // Source-over painting two faded poses directly lets the ice show through.
  poseCtx.globalCompositeOperation='lighter';
  poseCtx.globalAlpha=1-blend;
  poseCtx.drawImage(first[0],...poseSource(...first,options),0,0,size,size);
  poseCtx.globalAlpha=blend;
  poseCtx.drawImage(second[0],...poseSource(...second,options),0,0,size,size);
  ctx.save();
  ctx.translate(x,y);
  if(options.flip)ctx.scale(-1,1);
  if(options.twist)ctx.rotate(options.twist);
  ctx.globalAlpha=options.alpha??1;
  ctx.drawImage(poseLayer,-height/2,-height*.89,height,height);
  ctx.restore();
}
function cycle(image, frames, phase, x,y,height,options){
  const index=Math.floor(phase);
  drawPoses(x,y,height,[image,...frames[index%frames.length]],[image,...frames[(index+1)%frames.length]],phase-index,options);
}
function timedPoses(x,y,height,phases,time,options){
  let index=0;
  while(index+1<phases.length&&time>=phases[index+1][0])index++;
  const [start,...first]=phases[index];
  const next=phases[index+1];
  if(!next){actorFrame(first[0],first[1],first[2],x,y,height,options);return;}
  drawPoses(x,y,height,first,next.slice(1),(time-start)/(next[0]-start),options);
}
function heroAura(who,x,y){
  if(!who.veil&&!who.reveal&&!who.venom&&!who.rally&&!who.action?.holding)return;
  const effects=activeStatuses(who);
  if(!effects.length&&!who.action?.holding)return;
  ctx.save();
  const colors=effects.map(([,effect])=>effect.color);
  if(who.action?.holding)colors.push('#f3d293');
  for(const [i,color] of colors.entries()){
    const pulse=.65+.18*Math.sin(now*5+i);
    ctx.globalAlpha=pulse;ctx.strokeStyle=color;ctx.lineWidth=2;
    ctx.beginPath();ctx.ellipse(x,y-4,24+i*5,9+i*3,-.09,0,Math.PI*2);ctx.stroke();
    const glow=ctx.createRadialGradient(x,y-48,5,x,y-48,50+i*4);
    glow.addColorStop(0,color+'5e');glow.addColorStop(1,color+'00');
    ctx.fillStyle=glow;ctx.fillRect(x-61,y-109,122,122);
  }
  ctx.restore();
}
const snow=createIceDrift();
const iceMirror=Object.assign(document.createElement('canvas'),{width:768,height:456}).getContext('2d');
function hero(who=player){
  const other=who!==player;
  const x=other?who.viewX:who.x,y=other?who.viewY:who.y;
  if(!other&&['waking','intro','reveal','customization'].includes(state)){
    const key=state==='waking'?(wake<.52?0:1):state==='intro'?1:state==='reveal'&&wake<.48?2:3;
    actorFrame(introAtlas,0,key,x,y,143,{rows:1});
    return;
  }
  const d=direction(who);
  const alpha=((who.veil>0&&who.veilKind==='shadow')||who.hidden) ? .49 : 1;
  if(!other&&state==='play'&&(who.weapon==='crossbow'||who.spell==='lance'||who.spell==='quarrel')){
    ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(who.dy,who.dx));
    ctx.fillStyle='#b1f8ff';ctx.strokeStyle='#0a3c55';ctx.lineWidth=1.5;
    ctx.beginPath();ctx.moveTo(45,0);ctx.lineTo(30,-6);ctx.lineTo(34,0);ctx.lineTo(30,6);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
  }
  if(other||state==='play')heroAura(who,x,y);
  if(wardrobe){
    const identity=other?who.art:player;
    if(!other&&settings.quality!=='low'&&who.hp>0&&(zone.groups||!reducedMotion.matches)){
      const g=iceMirror;
      g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,768,456);
      g.setTransform(2,0,0,2,384-x*2,412-y*2);
      wardrobe.draw(g,who,x,y,d,alpha,now,identity);
      if(!reducedMotion.matches)afterimage(ctx,g.canvas,x,y,now,who.action?.kind==='dodge'||who.action?.kind==='cast'&&(who.action.spell==='rush'||profiles[who.action.spell]?.dash));
      if(zone.groups){
      ctx.save();ctx.translate(x,y);ctx.scale(1,-.58);ctx.globalAlpha=.17;
      ctx.drawImage(g.canvas,-192,-206,384,228);ctx.restore();
      }
      ctx.drawImage(g.canvas,x-192,y-206,384,228);
    }else wardrobe.draw(ctx,who,x,y,d,alpha,now,identity);
  }
  if(other){
    ctx.save();ctx.font='600 13px system-ui';ctx.textAlign='center';ctx.lineWidth=3;
    ctx.strokeStyle='#091221';ctx.fillStyle='#c5daff';
    const nameY=y-164;
    ctx.strokeText(who.name,x,nameY);ctx.fillText(who.name,x,nameY);ctx.restore();
  }
}
function enemy(scout){
  const chief=bossOf(scout);
  if(!chief&&scout.hp>0){
    ctx.save();ctx.translate(isGuest()?scout.viewX:scout.x,isGuest()?scout.viewY:scout.y);
    ctx.fillStyle='#0714304d';ctx.beginPath();ctx.ellipse(0,-2,28,8,0,0,Math.PI*2);ctx.fill();ctx.restore();
  }
  if(scout.hp>0&&(scout.swing>=0||scout.openUntil>now)){
    const x=isGuest()?scout.viewX:scout.x,y=isGuest()?scout.viewY:scout.y;
    const a=attackOf(scout),p=scout.swing/a.contact;
    if(exposed(scout)||scout.openUntil>now){
      paintEffect('marker',x,y-13,46,-scout.swing*2,.75);
    }else if(p<1&&scout.type!=='hexer'&&scout.type!=='cinder'){
      const bearing=Math.atan2(scout.dy,scout.dx),half=Math.acos(scout.type==='bandit'?.38:.59);
      ctx.save();ctx.translate(x,y);ctx.rotate(bearing);
      const light=ctx.createRadialGradient(0,0,0,0,0,a.reach);
      light.addColorStop(0,'rgba(135,14,32,0)');
      light.addColorStop(.92,'rgba(190,37,43,'+(.09+.24*p)+')');
      light.addColorStop(1,'rgba(255,181,99,'+(.34+.61*p)+')');
      ctx.fillStyle=light;ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,a.reach,-half,half);ctx.fill();ctx.restore();
    }
  }
  if(chief){
    const x=isGuest()?scout.viewX:scout.x,y=isGuest()?scout.viewY:scout.y;
    drawLord(ctx,enemyArt.court,chief,scout,x,y,now,player);
    return;
  }
  if(scout.type==='hexer'||scout.type==='cinder'){
    const x=isGuest()?scout.viewX:scout.x,y=isGuest()?scout.viewY:scout.y,d=direction(scout),art=enemyArt[scout.type];
    const height=scout.type==='cinder'?109:136;

    if(!scout.hp){actorFrame(art,1,d,x,y,height,{alpha:scout.drop?.76:.45,twist:1.35});return;}
    if(scout.swing>=0){
      const timing=scout.type==='cinder'?bombStrike:hexStrike;
      const p=scout.swing/timing.contact;
      const load=Math.sin(Math.PI*clamp(p,0,1)),snap=Math.sin(Math.PI*clamp((scout.swing-timing.contact)/(timing.end-timing.contact),0,1));
      timedPoses(x,y+load*4,height,[[0,art,0,d],[timing.contact*.42,art,2,d],[timing.contact,art,3,d],[timing.end*.93,art,0,d]],scout.swing,{twist:scout.dx*(.16*snap-.12*load)});
      if(scout.swing>timing.contact*.32&&scout.swing<timing.contact)paintEffect('marker',x,y-110,36,0,.8);
    }else if(scout.hurt>0)actorFrame(art,0,d,x,y,height,{twist:-.16});
    else if(Math.hypot(scout.vx,scout.vy)>15)cycle(art,[[0,d],[1,d]],scout.walk*3,x,y-4*Math.abs(Math.sin(scout.walk*3*Math.PI)),height,{twist:.055*Math.sin(scout.walk*3*Math.PI)});
    else actorFrame(art,0,d,x,y+Math.sin(now*3+scout.x)*1.6,height,{twist:.026*Math.sin(now*2.4+scout.y)});
    return;
  }
  const [scoutAtlas,scoutVertical]=enemyArt[scout.type];
  const remote=isGuest();
  const x=remote?scout.viewX:scout.x,y=remote?scout.viewY:scout.y;
  const height=136;

  const opts={flip:scout.dx>0};
  const heading=direction(scout);
  const vertical=heading===0||heading===2;
  const walkRows=heading===0?0:1;
  const swingRows=heading===0?2:3;
  if(!scout.hp) {
    const fallen={...opts,alpha:scout.drop?1:.67};
    if(scout.dead>0)timedPoses(x,y,height,[[0,scoutAtlas,2,1],[.10,scoutAtlas,2,2],[.23,scoutAtlas,2,3]],.31-scout.dead,fallen);
    else actorFrame(scoutAtlas,2,3,x,y,height,fallen);
    return;
  }
  if(scout.hurt>0){
    timedPoses(x,y,height,[[0,scoutAtlas,2,1],[.12,scoutAtlas,2,2],[.26,scoutAtlas,2,3]],.36-scout.hurt,opts);
  }else if(scout.swing>=0){
    const a=attackOf(scout);
    const lean=Math.sin(Math.PI*clamp(scout.swing/a.contact,0,1));
    const drive=Math.sin(Math.PI*clamp((scout.swing-a.prepare)/(a.end-a.prepare),0,1));
    const twist=(lean*.13-drive*.18)*Math.abs(scout.dx);
    const hop=scout.type==='horde'?16*Math.sin(Math.PI*clamp((scout.swing-a.prepare)/(a.contact-a.prepare),0,1)):0;
    if(vertical)timedPoses(x,y+lean*5-drive*3-hop,height,[
      [0,scoutVertical,walkRows,0],[a.prepare*.76,scoutVertical,swingRows,0],[a.contact,scoutVertical,swingRows,1],
      [a.follow,scoutVertical,swingRows,2],[a.end-.12,scoutVertical,swingRows,3]
    ],scout.swing,{});
    else timedPoses(x,y+lean*5-drive*3-hop,height,[
      [0,scoutAtlas,2,0],[a.prepare*.76,scoutAtlas,1,0],[a.contact,scoutAtlas,1,1],
      [a.follow,scoutAtlas,1,2],[a.end-.12,scoutAtlas,1,3]
    ],scout.swing,{...opts,twist});
  }else if(Math.hypot(scout.vx,scout.vy)>18){
    const row=vertical?walkRows:scout.alert?3:0;
    cycle(vertical?scoutVertical:scoutAtlas,[[row,0],[row,1],[row,2],[row,3]],scout.walk*4,x,y-(scout.alert?5:2)*Math.abs(Math.sin(scout.walk*2*Math.PI)),height,{...(vertical?{}:opts),twist:.035*Math.sin(scout.walk*2*Math.PI)});
  }else{
    if(vertical)actorFrame(scoutVertical,walkRows,0,x,y,height);
    else actorFrame(scoutAtlas,2,0,x,y,height,{...opts,twist:.032*Math.sin(now*2.6+scout.x)});
  }
}
function drawChatBubble(id,x,y){
  const bubble=chatBubbles.get(id);
  if(!bubble)return;
  if(bubble.until<=performance.now()){chatBubbles.delete(id);return;}
  ctx.save();
  ctx.font='600 14px system-ui';ctx.textAlign='center';
  const height=14+bubble.lines.length*17;
  const width=20+Math.max(...bubble.lines.map(line=>ctx.measureText(line).width));
  const base=Math.max(camera.y+8,y-156-height);
  const center=clamp(x,camera.x+width/2+8,camera.x+camera.w-width/2-8);
  const left=center-width/2;
  ctx.fillStyle='#0a1c2bee';ctx.strokeStyle='#82a6af';ctx.lineWidth=1.2;
  ctx.fillRect(left,base,width,height);ctx.strokeRect(left,base,width,height);
  ctx.fillStyle='#fff2cb';
  for(const [i,line] of bubble.lines.entries())ctx.fillText(line,center,base+17+i*17);
  ctx.restore();
}
function drawGlint(x,y,offset=0){
  const pulse=.5+.5*Math.sin(now*3.3+offset);
  const size=19+pulse*9;
  ctx.save();
  ctx.globalAlpha=.65+pulse*.34;
  ctx.drawImage(glintArt,x-size/2,y-size/2-pulse*5,size,size);
  ctx.restore();
}
function drawLoot(enemy){
  const x=isGuest()?enemy.viewX:enemy.x,y=isGuest()?enemy.viewY:enemy.y;
  const pulse=.5+.5*Math.sin(now*5+enemy.index*.7);
  const size=clamp(32/camera.zoom,30,51)+pulse*8;
  const markerY=y-26-pulse*6;
  ctx.save();
  ctx.shadowColor='#ffe396';ctx.shadowBlur=11;
  ctx.drawImage(glintArt,x-size/2,markerY-size/2,size,size);
  ctx.shadowBlur=0;
  ctx.font='700 '+clamp(14/camera.zoom,12,22)+'px system-ui';
  ctx.textAlign='center';ctx.lineWidth=4;ctx.strokeStyle='#081523';ctx.fillStyle='#fff0bd';
  ctx.strokeText('Loot',x,markerY-size*.54);ctx.fillText('Loot',x,markerY-size*.54);
  ctx.restore();
}
const artTiles={sword:0,heavy:1,dirk:2,rush:3,rime:4,rupture:4,well:5,mercy:6,dawn:7,judgment:7,fire:8,fan:0,staff:6};
const artSizes={sword:162,heavy:215,dirk:117,rush:206,rime:248,rupture:375,well:316,mercy:196,dawn:540,judgment:110,fire:278,fan:120,staff:136};
const effectFrames={sword:0,heavy:1,staff:0,dirk:0,shadow:2,ward:3,orb:4,impact:5,absorb:6,marker:7};
function paintEffect(kind,x,y,size,angle,alpha){
  if(Object.hasOwn(artTiles,kind)){
    const i=artTiles[kind];
    ctx.save();ctx.translate(x,y);ctx.globalAlpha=alpha;
    ctx.rotate(angle+(i<=1?Math.PI:0));
    const w=artsAtlas.width/3,h=artsAtlas.height/3;
    ctx.drawImage(artsAtlas,i%3*w+3,Math.floor(i/3)*h+4,w-6,h-8,-size/2,-size/2,size,size);
    ctx.restore();return;
  }
  const frame=effectFrames[kind];
  if(frame===undefined||!alpha) return;
  const tileW=effectAtlas.width/4,tileH=effectAtlas.height/2;
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.globalAlpha=alpha;
  ctx.drawImage(effectAtlas,frame%4*tileW,Math.floor(frame/4)*tileH,tileW,tileH,-size/2,-size/2,size,size);
  ctx.restore();
}
function onCamera(x,y,left,right,above,below){
  return x>=camera.x-left&&x<=camera.x+camera.w+right&&y>=camera.y-above&&y<=camera.y+camera.h+below;
}
function boltBehindHero(shot){
  return shot.kind==='bolt'&&shot.left>kit.crossbow.reach-72&&Math.sin(shot.angle)<-.7;
}
function paintShot(shot){
  // Keep flight level with the raised hands. Collision stays on the ground plane.
  const x=shot.x,y=shot.y-(shot.kind==='hex'?(bossOf(encounters.get(shot.owner)??{})?103:65):(shot.kind==='bolt'||shot.kind==='skillBolt')?103:94);
  if(!onCamera(x,y,56,56,56,56))return;
  ctx.save();ctx.translate(x,y);ctx.rotate(shot.angle);
  if(shot.kind==='bolt'||shot.kind==='skillBolt')ctx.drawImage(boltArt,-26,-4,52,8);
  else if(shot.kind==='hex')ctx.drawImage(hexArt,-28,-13,56,26);
  else ctx.drawImage(lanceArt,-51,-16,102,32);
  ctx.restore();
}
function vfx(){
  for(const fx of effects){
    if(fx.life<=0) continue;
    const phase=1-fx.life/fx.max;
    const strike=fx.kind==='sword'||fx.kind==='heavy';
    const base=artSizes[fx.kind]??(fx.kind==='impact'?83:162);
    const envelope=Math.min(1,(1-phase)*2.8);
    const size=base*(.58+phase*.7),margin=size*.72;
    if(onCamera(fx.x,fx.y,margin,margin,margin,margin))paintEffect(fx.kind,fx.x,fx.y,size,fx.angle+(strike?(phase-.5)*1.24:fx.kind==='well'?phase*4:0),envelope);
  }
  for(const shot of shots.values())if(!boltBehindHero(shot))paintShot(shot);
}
function actorDepth(actor){return actor===player?actor.y:actor.type&&!isGuest()?actor.y:actor.viewY;}
function compareActorDepth(a,b){return actorDepth(a)-actorDepth(b);}
function draw(){
  if(!drawTerrain||state==='start'||state==='title'||!viewport) return;
  const {width,height,scale}=viewport;
  const cinematic=['waking','intro','reveal','customization'].includes(state);
  const openingZoom=1.48+.16*Math.min(1,wake/1.36);
  camera.zoom=Math.max(width/1150,height/780,.58);
  if(cinematic)camera.zoom=Math.min(camera.zoom*(state==='waking'?openingZoom:1.64),height/320);
  frameField(camera,player,width,height,world,now,reducedMotion.matches,cinematic);
  const zoom=camera.zoom*scale;
  const shake=clamp(1-(now-jolt.start)/.155,0,1);
  const recoilWave=shake*shake*Math.cos((1-shake)*8);
  const offset=(v,d,max)=>clamp(v+d*recoilWave,0,Math.max(0,max));
  ctx.setTransform(zoom,0,0,zoom,-offset(camera.x,jolt.x,world.width-camera.w)*zoom,-offset(camera.y,jolt.y,world.height-camera.h)*zoom);
  drawTerrain(ctx,camera,settings.quality==='low');

  if(zone.hazard&&onCamera(zone.hazard.x,zone.hazard.y,155,155,155,155)){
    paintEffect('shadow',zone.hazard.x,zone.hazard.y,zone.hazard.radius*2,now*.14,.54);
  }
  for(const shot of shots.values())if(boltBehindHero(shot))paintShot(shot);
  actorLayers.length=0;
  actorLayers.push(player);
  for(const [i,x,y] of zone.structures??zone.sites??[]){
    if(onCamera(x,y,310,310,65,i>=9?915:620))actorLayers.push({site:i,x,y,viewY:y-34});
  }
  const remote=isGuest();
  if(!cinematic){
    for(const scout of encounters.values()){
      const x=remote?scout.viewX:scout.x,y=remote?scout.viewY:scout.y;
      if(presentEnemy(scout)&&onCamera(x,y,225,225,65,275))actorLayers.push(scout);
    }
    for(const {hero:member} of party.values()){
      if(member?.alive&&onCamera(member.viewX,member.viewY,105,105,32,160))actorLayers.push(member);
    }
  }
  actorLayers.sort(compareActorDepth);
  for(const actor of actorLayers){
    if(actor.site!==undefined){
      ctx.save();
      const tall=actor.site>=9;
      const height=tall?915:580;
      if(player.y<actor.viewY&&player.y>actor.y-height&&Math.abs(player.x-actor.x)<248)ctx.globalAlpha=.24;
      else if(actorLayers.some(a=>a.type&&a.alert&&actorDepth(a)<actor.viewY&&actorDepth(a)>actor.y-height&&Math.abs(a.x-actor.x)<200))ctx.globalAlpha=.45;
      landmark(ctx,loadedArt.get('landmarks'),actor.site,actor.x,actor.y,loadedArt.get('spires'));
      ctx.restore();
    }else if(actor.type)enemy(actor);
    else hero(actor);
  }
  vfx();
  snow(ctx,camera,now,settings.quality==='low');
  if(!cinematic){
    if(player.zone==='watchfire'&&!player.scavenged&&onCamera(startPoint.x,startPoint.y,50,50,30,70))drawGlint(startPoint.x-15,startPoint.y-32);
    if(!player.relic){
      if(player.zone==='watchfire'&&onCamera(relicSupply.x,relicSupply.y,50,50,30,70)){
        ctx.drawImage(relicArt,relicSupply.x-11,relicSupply.y-28,22,24);
        drawGlint(relicSupply.x,relicSupply.y-15,.9);
      }

    }
    for(const camp of activeCamps(player)){
      if(!onCamera(camp.x,camp.y,120,120,70,90))continue;
      drawGlint(camp.x,camp.y-30,1.4);
      ctx.save();ctx.textAlign='center';ctx.font='600 13px Cinzel,Georgia,serif';ctx.lineWidth=4;
      ctx.strokeStyle='#041323';ctx.fillStyle='#ffe2a5';
      ctx.strokeText(camp.name,camp.x,camp.y-59);ctx.fillText(camp.name,camp.x,camp.y-59);ctx.restore();
    }
    if(!onIce()&&onCamera(zone.gate.x,zone.gate.y,50,50,30,70))drawGlint(zone.gate.x,zone.gate.y-22,1);
    if(zone.next&&player.run.complete)drawGlint(zone.next.x,zone.next.y-22,1.6);
    drawFires();
    if(onIce()&&!player.watch.finished){
      const p=plan(player.watch);
      for(const [index,s] of sites.entries())if(!(player.watch.marks&(1<<index)))drawGlint(s.x,s.y,p.required.includes(index)?2:1);
      if(p.unlocked)drawGlint(dial.x,dial.y,1.6);
    }
    const relay=!lastStand(encounters)&&relayTarget(player);
    if(relay&&onCamera(relay.x,relay.y,64,64,64,64))drawGlint(relay.x,relay.y-24,1.7);
    for(const cache of zone.caches){
      if(cache.guards&&!player.cacheClaims.includes(cache.id))for(const id of cache.guards){
        const sentry=encounters.get(id+'-0');
        if(sentry?.hp>0&&onCamera(sentry.x,sentry.y,50,50,28,180))paintEffect('marker',sentry.x,sentry.y-147,35,now*.7,.86);
      }
      if(!cache.captain&&!player.cacheClaims.includes(cache.id)&&onCamera(cache.x,cache.y,50,50,30,70)){
        drawGlint(cache.x,cache.y-22,2);
        if(zone.mission?.mode==='raid')paintEffect('fire',cache.x,cache.y-32,53,0,.82);
      }
    }
    for(const scout of encounters.values()){
      const x=remote?scout.viewX:scout.x,y=remote?scout.viewY:scout.y;
      if(scout.hp&&(warden(scout)||scout.id===herald||scout.id==='keeper-0')&&onCamera(x,y,110,110,20,270)){
        const b=bossOf(scout),top=Math.max(camera.y+52,y-b.height-(b.float?41:15));
        const margin=Math.min(152,camera.w*.4);
        bossBar(ctx,b,scout,clamp(x,camera.x+margin,camera.x+camera.w-margin),top,now,exposed(scout)||scout.openUntil>now,camera.zoom);
      }
      if(scout.drop&&onCamera(x,y,80,80,30,110))drawLoot(scout);
      if(player.reveal>0&&liveEnemy(scout)){
        const x=clamp(scout.x,camera.x+42,camera.x+camera.w-42);
        const y=clamp(scout.y-138,camera.y+94,camera.y+camera.h-100);
        paintEffect('marker',x,y,38,0,.85);
      }
    }
    paintContact(ctx,now,reducedMotion.matches);
    if(coopStarted){
      drawChatBubble(isGuest()?guestId:'host',player.x,player.y-25);
      for(const {hero} of party.values()){
        if(hero&&onCamera(hero.viewX,hero.viewY,105,105,32,160))drawChatBubble(hero.id,hero.viewX,hero.viewY-25);
      }
    }
  }
  if(settings.quality!=='low')atmosphere(ctx,viewport,zone.mission?.mode);
  if(state==='play')overlay(ctx,viewport,now,reducedMotion.matches);
}
function resize(){
  const width=canvas.clientWidth,height=canvas.clientHeight;
  if(!width||!height) return;
  const max=settings.quality==='low'?.82:1.75;
  const scale=Math.min(devicePixelRatio||1,max,2560/width,1600/height);
  const w=Math.max(1,Math.round(width*scale)),h=Math.max(1,Math.round(height*scale));
  if(canvas.width!==w || canvas.height!==h){canvas.width=w;canvas.height=h;}
  viewport={width,height,scale};
}
function frame(timestamp){
  const elapsed=Math.max(0,timestamp-last);last=timestamp;
  const dt=Math.min(.05,elapsed/1000);
  if(!document.hidden){
    now+=dt;
    if(wardrobe&&$('character').open&&!$('field-preview').hidden)wardrobe.animate($('field-preview'),appearanceDraft,draftKit(),now);
    if(state!=='title'&&state!=='start'&&!viewport) resize();
    if(!$('options').open||coopStarted) tick(dt);
    if(coopStarted&&now>=nextPacket)transmit();
    const blend=1-Math.exp(-19*dt);
    for(const partner of readyTeammates()){
      const x=partner.viewX,y=partner.viewY;
      partner.viewX+=(partner.x-partner.viewX)*blend;partner.viewY+=(partner.y-partner.viewY)*blend;
      partner.walk+=Math.hypot(partner.viewX-x,partner.viewY-y)/(partner.guard?68:partner.crouch?85:partner.sprint?146:116);
      if(partner.action&&!partner.action.holding)partner.action.t+=dt;
      partner.veil=Math.max(0,partner.veil-dt);partner.reveal=Math.max(0,partner.reveal-dt);partner.venom=Math.max(0,partner.venom-dt);partner.rally=Math.max(0,partner.rally-dt);
      partner.hurt=Math.max(0,partner.hurt-dt);partner.block=Math.max(0,partner.block-dt);
    }
    if(isGuest()){
      for(const scout of encounters.values()){
        const x=scout.viewX,y=scout.viewY;
        scout.viewX+=(scout.x-scout.viewX)*blend;scout.viewY+=(scout.y-scout.viewY)*blend;
        scout.walk+=Math.hypot(scout.viewX-x,scout.viewY-y)/91;
        if(scout.swing>=0)scout.swing=Math.min(attackOf(scout).end,scout.swing+dt);
        scout.hurt=Math.max(0,scout.hurt-dt);
        scout.dead=Math.max(0,scout.dead-dt);
      }
    }
    draw();
  }
  if(settings.fps&&!document.hidden&&elapsed>0&&elapsed<1200){
    frameTime+=elapsed;frameCount++;
    if(frameTime>=500){
      $('fps').textContent=Math.round(frameCount*1000/frameTime)+' FPS · '+(frameTime/frameCount).toFixed(1)+' ms';
      frameTime=0;frameCount=0;
    }
  }
  requestAnimationFrame(frame);
}
const buttons={ControlLeft:'crouch',ControlRight:'crouch',KeyC:'crouch',KeyJ:'attack',KeyF:'bash',Space:'dodge',KeyQ:'cast',KeyK:'cast',KeyH:'heal'};
const moves=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight']);
window.addEventListener('keydown',event=>{
  if(state==='start'&&(event.code==='Enter'||event.code==='Space')&&assetsReady){
    event.preventDefault();pressStart();return;
  }
  if(state!=='play'||$('rest').open||$('options').open||$('character').open||$('hero-sheet').open||/^(INPUT|SELECT)$/.test(event.target.tagName)) return;
  if(/^Digit[1-6]$/.test(event.code)&&canAct()){
    const index=Number(event.code.at(-1))-1;
    if(player.slots[index]){player.powerTier=index;player.spell=player.slots[index];updateHud();}
    else if(index<=maxGrade(player.rank))notify('Learn a '+grades[index]+' art at camp.');
    else notify('Unlock '+grades[index]+' arts at rank '+artRanks[index]);
    return;
  }
  if(event.code==='Tab'&&!event.shiftKey&&event.target===canvas){event.preventDefault();openSheet();return;}
  if(moves.has(event.code)){event.preventDefault();keys.add(event.code);}
  if(event.code==='ShiftLeft'||event.code==='ShiftRight'){event.preventDefault();keys.add(event.code);}
  if(event.code==='Space'&&event.target.tagName==='BUTTON') return;
  if(buttons[event.code]){event.preventDefault();if(!event.repeat) action(buttons[event.code]);}
  if(event.code==='KeyE'&&!event.repeat) interact();
});
window.addEventListener('keyup',event=>keys.delete(event.code));
canvas.addEventListener('contextmenu',event=>event.preventDefault());
canvas.addEventListener('mousedown',event=>{
  if(!canAct())return;
  event.preventDefault();canvas.focus({preventScroll:true});
  if(event.button===0)pressAttack('mouse');
  if(event.button===1)action('cast');
  if(event.button===2)mouseGuard=true;
});
window.addEventListener('mouseup',event=>{
  if(event.button===0)releaseAttack('mouse');
  if(event.button===2)mouseGuard=false;
});
canvas.addEventListener('wheel',event=>{
  if(!canAct()||!event.deltaY)return;
  event.preventDefault();changePower(Math.sign(event.deltaY));
},{passive:false});
window.addEventListener('blur',clearInputs);
window.addEventListener('resize',resize);
function pressStart(){
  if(state!=='start'||!assetsReady)return;
  sound.start();display('title');$('begin').focus({preventScroll:true});
}
$('press-start').addEventListener('click',pressStart);
function updateStick(event){
  const box=$('stick').getBoundingClientRect();
  const dx=(event.clientX-box.x-box.width/2)/(box.width*.40),dy=(event.clientY-box.y-box.height/2)/(box.height*.40);
  const span=Math.max(1,Math.hypot(dx,dy));
  stick.x=dx/span;stick.y=dy/span;
  $('stick').firstElementChild.style.transform='translate('+stick.x*box.width*.31+'px,'+stick.y*box.height*.31+'px)';
}
$('stick').addEventListener('pointerdown',event=>{
  if(stick.id!==null) return;
  stick.id=event.pointerId;
  $('stick').setPointerCapture(event.pointerId);
  updateStick(event);
});
$('stick').addEventListener('pointermove',event=>{if(stick.id===event.pointerId)updateStick(event);});
for(const type of ['pointerup','pointercancel','lostpointercapture']) $('stick').addEventListener(type,event=>{
  if(stick.id!==event.pointerId)return;
  stick.id=null;stick.x=stick.y=0;
  $('stick').firstElementChild.style.transform='';
});
const strikeControl=document.querySelector('[data-action=attack]');
strikeControl.addEventListener('pointerdown',event=>{
  if(event.button!==0)return;
  event.preventDefault();strikeControl.setPointerCapture(event.pointerId);
  pressAttack(event.pointerId);
});
strikeControl.addEventListener('pointerup',event=>releaseAttack(event.pointerId));
for(const type of ['pointercancel','lostpointercapture'])strikeControl.addEventListener(type,event=>{
  if(bufferedAction?.pointer===event.pointerId)bufferedAction=null;
  if(attackHold===event.pointerId){attackHold=null;if(player.action?.holding)player.action=null;}
});
strikeControl.addEventListener('click',event=>{if(event.detail===0)action('attack');});
for(const button of document.querySelectorAll('[data-action]:not([data-action=guard]):not([data-action=sprint]):not([data-action=attack])')){
  button.addEventListener('pointerdown',event=>{if(event.button===0){event.preventDefault();action(button.dataset.action);}});
  button.addEventListener('click',event=>{if(event.detail===0)action(button.dataset.action);});
}
const guardControl=document.querySelector('[data-action=guard]');
const sprintControl=document.querySelector('[data-action=sprint]');
sprintControl.addEventListener('pointerdown',event=>{
  if(sprintPointer!==null)return;
  sprintPointer=event.pointerId;sprintControl.setPointerCapture(event.pointerId);
});
for(const type of ['pointerup','pointercancel','lostpointercapture']) sprintControl.addEventListener(type,event=>{
  if(event.pointerId===sprintPointer)sprintPointer=null;
});
guardControl.addEventListener('pointerdown',event=>{
  if(guardPointer!==null)return;
  guardPointer=event.pointerId;guardControl.setPointerCapture(event.pointerId);
});
for(const type of ['pointerup','pointercancel','lostpointercapture']) guardControl.addEventListener(type,event=>{
  if(event.pointerId===guardPointer)guardPointer=null;
});
guardControl.addEventListener('keydown',event=>{
  if(event.code==='Space'||event.code==='Enter'){event.preventDefault();keys.add('KeyQ');}
});
guardControl.addEventListener('keyup',event=>{
  if(event.code==='Space'||event.code==='Enter')keys.delete('KeyQ');
});
$('interact').addEventListener('click',interact);
$('begin').addEventListener('click',()=>begin(null));
$('resume').addEventListener('click',()=>{const saved=book.all()[0];if(saved)begin(saved);});
$('load').addEventListener('click',openSaves);
$('close-saves').addEventListener('click',()=>$('saves').close());
$('next').addEventListener('click',()=>{
  sound.start();
  if(state==='death'){
    if(isGuest())coop.send({kind:'respawn-request'});
    else respawn();
    return;
  }
  if(state==='dispatch'){if(endingPages.length){readEnding();return;}sound.state('crossing');display('play');return;}
  line++;
  if(line>=story.length){wake=0;display('reveal');return;}
  showLine('',story[line],line===story.length-1?'Draw back the blanket':'Continue');
});
$('weapon').addEventListener('change',event=>{player.weapon=event.target.value;restLabels();restSave();});
$('art-grade').onchange=e=>{player.powerTier=Number(e.target.value);player.spell=player.slots[player.powerTier];restLabels();updateHud();restSave();};
$('spell').addEventListener('change',event=>{player.slots[player.powerTier]=player.spell=event.target.value;restLabels();updateHud();restSave();});
$('power-upgrade').addEventListener('click',()=>{
  if(!$('rest').open||watchfireOccupied()||!player.inventory.powers.includes(player.spell))return;
  const tier=player.powerRanks[player.spell]??0,cost=powerTierCost(tier);
  if(player.renown<cost||techniques[player.spell]||tier>=maxGrade(player.rank))return;
  player.renown-=cost;player.powerRanks[player.spell]=tier+1;syncArts(player);
  restLabels();updateHud();restSave();sound.play('save');
  notify(grades[tier+1]+' · '+powerNames[player.spell]+' unlocked');
});
$('status-badge').addEventListener('click',openSheet);
$('next-power').addEventListener('click',()=>{if(canAct())changePower(1);});
$('gear').addEventListener('change',event=>{
  const fraction=player.hp/maxHealth();
  player.gear=event.target.value;player.field=fieldValues(player.stats,player.gear);
  player.hp=maxHealth()*fraction;
  restLabels();updateHud();restSave();
});
function restAtWatchfire(){
  const camp=campAt(player,player);
  if(!camp)return;
  player.checkpoint=camp.id;
  player.fire=true;player.hp=maxHealth();player.stamina=player.field.stamina;player.focus=player.field.focus;player.action=null;player.veil=0;player.reveal=0;player.rally=0;player.venom=0;player.venomTick=0;
  fires.length=0;shots.clear();
  if(!isGuest())resetEncounters();
  player.charges=player.relic?relicCharges:0;
  player.relicHits=0;player.focusHits=0;
  restSave();
  restLabels();
  updateHud();
  sound.play('save');
  notify(storageOk?'Rested · Progress saved':'Rested · This browser could not save');
}
$('hunt-toggle').addEventListener('click',()=>{
  if(isGuest()||onIce()||zone.groups||!cleared(player)||!campAt(player,player))return;
  if(!canRestTogether()){
    $('hunt-info').textContent='Gather the party at this camp and clear nearby enemies first.';
    return;
  }
  player.patrol.active=!player.patrol.active;
  if(player.patrol.active){
    restAtWatchfire();
    if(coopStarted)coop.send({kind:'rest'});
  }else{restSave();restLabels();updateHud();}
  if(coopStarted)sendWorld();
  $('rest').close();
  notify(player.patrol.active?patrolBrief(player):'Hunt ended.',6);
});
$('heal').addEventListener('click',()=>{
  if(watchfireOccupied()){notify('Defeat or draw away enemies before resting.');return;}
  if(coopStarted){
    if(!canRestTogether()){notify('The party must be at the watchfire.');return;}
    coop.send({kind:coop.role==='guest'?'rest-request':'rest'});
    if(coop.role==='guest')return;
  }
  restAtWatchfire();
  if(coopStarted)sendWorld();
});
$('leave').addEventListener('click',()=>$('rest').close());
$('change-armor').addEventListener('click',()=>openCharacter('refit'));
$('rest').addEventListener('close',()=>{sound.state('crossing');clearInputs();canvas.focus({preventScroll:true});});
function survey(local){
  const image=$('chart-image'),symbols=$('chart-symbols'),pin=$('chart-marker');
  $('chart-mode').textContent=local?'World chart':'Field map';
  $('chart-mode').setAttribute('aria-pressed',String(local));
  image.src=local&&drawTerrain.chart?drawTerrain.chart():'./assets/'+(local?zone.art:'crossing-chart')+'.webp';
  image.alt=local?zone.name+' field survey':'The frozen sea between the Kingdom watch line and Hornbach';
  symbols.replaceChildren();pin.hidden=local;
  if(!local){
    const [left,top]=zone.marker;
    pin.style.left=left+'%';pin.style.top=top+'%';
    pin.dataset.zone=player.zone;pin.textContent='◆ '+zone.name;
    $('chart-key').textContent='Rotia’s western watch line begins at the Last Watchfire. The relay towers lead east to Hornbach. Beyond the beacon, the Drowned Astrolabe guards the evacuation route.';
    return;
  }
  function mark(p,text,kind=''){
    const el=document.createElement('span');
    el.textContent=text;el.className=kind;
    el.style.left=100*p.x/zone.width+'%';el.style.top=100*p.y/zone.height+'%';
    symbols.append(el);
  }
  for(const camp of activeCamps(player))mark(camp,'✦');
  if(onIce()){
    const p=plan(player.watch);
    if(!player.watch.finished){
      for(const [i,s] of sites.entries())if(!(player.watch.marks&(1<<i)))mark(s,s.dir,p.required.includes(i)?'':'optional');
      if(p.unlocked)mark(dial,'◆');
    }
  }else{
    mark(zone.gate,'⇄');
    if(player.patrol.active){
      const ids=assignment(player).groups.map(([id])=>id);
      for(const e of encounters.values())if(liveEnemy(e)&&ids.includes(groupOf(e)))mark(e,'◆');
    }else if(player.zone==='watchfire'){
      if(!player.scavenged)mark(startPoint,'◆');
      else if(!player.western)mark({x:822,y:414},'◆');
      if(!player.relic)mark(relicSupply,'+','optional');
    }else if(zone.groups){
      if(player.run.complete)mark(zone.next,'»');
      else if(marks(player)>=zone.mission.quota)mark({x:9060,y:3520},'◆');
    }else if(!cleared(player))mark(relayTarget(player)??{x:1510,y:510},'◆');
    for(const cache of zone.caches)if(!player.cacheClaims.includes(cache.id))mark(cache,zone.groups?String(zone.caches.indexOf(cache)+1):'+','optional');
  }
  for(const peer of readyTeammates())if(peer.alive)mark(peer,'●','optional');
  mark(player,'','you');
  $('chart-key').textContent=zone.name+' · Cyan dot marks your position. Stars mark open camps. Gold marks orders and blue marks optional stops. '+$('objective').textContent;
}
function openChart(){
  survey(true);$('chart').showModal();
}
$('chart-mode').onclick=()=>survey(!$('chart-marker').hidden);
$('chart-button').addEventListener('click',openChart);
$('field-chart').addEventListener('click',openChart);
$('close-chart').addEventListener('click',()=>$('chart').close());
$('chart').addEventListener('close',()=>{if(!$('hero-sheet').open&&!$('rest').open)canvas.focus({preventScroll:true});});
$('settings').addEventListener('click',()=>{
  sound.start();clearInputs();$('return-title').hidden=state==='title';
  $('party-link').hidden=state!=='play'||isGuest();
  $('party-link').textContent=hostInvite?'Show invite link':'Host co-op';
  $('stop-coop').hidden=!hostInvite;
  $('options').showModal();
});
$('close-settings').addEventListener('click',()=>$('options').close());
$('return-title').addEventListener('click',()=>{
  endCoop();
  $('options').close();
  $('notice').textContent='';
  display('title');
  sound.state('title');
  updateTitle();
});
$('options').addEventListener('close',()=>{
  if(['intro','dispatch','death'].includes(state))$('next').focus();
  else if(state==='play') canvas.focus({preventScroll:true});
  else $('settings').blur();
});
function detachCoop(){
  coop=null;coopStarted=false;hostInvite=null;hostHead=null;
  party.clear();pendingWelcome.clear();
  worldFrame=null;guestId=null;
  clearChat();syncChatVisibility();
}
function endCoop(){
  const active=coop;
  detachCoop();
  active?.close();
  scaleEncounters();
}
function canRestTogether(){
  const members=readyTeammates().filter(hero=>hero.alive);
  return sameCamp(player,player,members,[...encounters.values()]);
}
function playerSnapshot(){
  const data=Object.fromEntries(['x','y','dx','dy','name','armor','crouch','moving','guard','sprint','hurt','block','weapon','rank','stats'].map(key=>[key,player[key]]));
  data.hidden=player.veil>0&&player.veilKind==='shadow';
  for(const key of ['veil','veilKind','reveal','venom','rally'])data[key]=player[key];
  data.charging=player.action?.holding===true;data.charged=player.action?.charged===true;
  data.alive=player.hp>0;
  data.heroId=player.id;
  data.portrait=player.portrait;data.face=player.face;
  data.gear=player.gear;data.spell=player.spell;
  data.step=player.action?.step;data.action=player.action?.kind;data.heading=player.action?.heading;data.time=player.action?.t;
  return data;
}
function setPartyHero(id,data){
  if(!data||![data.x,data.y,data.dx,data.dy].every(Number.isFinite)) return null;
  const member=party.get(id)??{};
  const prior=member.hero;
  const gear=Object.hasOwn(protection,data.gear)?data.gear:'scoutLeather';
  const armor=readArmor(data.armor),look=Object.values(armor).join('/')+'/'+gear;
  const art=prior?.art??{};
  const x=clamp(data.x,0,world.width),y=clamp(data.y,0,world.height);
  member.hero={
    id,x,y,viewX:prior?.viewX??x,viewY:prior?.viewY??y,look,art,heroId:typeof data.heroId==='string'?data.heroId.slice(0,64):'',
    dx:clamp(data.dx,-1,1),dy:clamp(data.dy,-1,1),name:cleanName(data.name)||'Rotian scout',
    guard:data.guard===true,crouch:data.crouch===true,sprint:data.sprint===true,moving:data.moving===true,
    hidden:data.hidden===true,alive:data.alive!==false,
    veil:Number.isFinite(data.veil)?clamp(data.veil,0,45):0,veilKind:data.veilKind==='shadow'?'shadow':'ward',
    reveal:Number.isFinite(data.reveal)?clamp(data.reveal,0,45):0,venom:Number.isFinite(data.venom)?clamp(data.venom,0,8):0,
    rally:Number.isFinite(data.rally)?clamp(data.rally,0,45):0,
    gear,armor,face:/^[0-5]{3}$/.test(data.face)?String(data.face):'000',portrait:portraits.includes(data.portrait)?data.portrait:'neutral',
    hurt:Number.isFinite(data.hurt)?clamp(data.hurt,0,.49):0,block:Number.isFinite(data.block)?clamp(data.block,0,.23):0,
    stats:readStats(data.stats),walk:prior?.walk??0,field:fieldValues(readStats(data.stats),gear),
    weapon:Object.hasOwn(kit,data.weapon)?data.weapon:'sword',spell:Object.hasOwn(powerNames,data.spell)?data.spell:'',
    rank:Number.isInteger(data.rank)?clamp(data.rank,1,50):1,
    action:['attack','dodge','cast','bash'].includes(data.action)?{kind:data.action,step:Number.isInteger(data.step)?clamp(data.step,0,4):0,heading:[0,1,2,3].includes(data.heading)?data.heading:0,t:Number.isFinite(data.time)?clamp(data.time,0,1):0,holding:data.charging===true,charged:data.charged===true}:null
  };
  party.set(id,member);
  if(!prior&&!isGuest())scaleEncounters();
  return member;
}
function worldFlags(){
  return {run:player.run,watch:player.watch,patrol:player.patrol,western:player.western,southern:player.southern,hexers:player.hexers,relay:player.relay,fire:player.fire,scavenged:player.scavenged,zone:player.zone,cacheClaims:player.cacheClaims,checkpoint:player.checkpoint};
}
function sendWorld(peer){
  const members=zone.groups?readyTeammates():[];
  const rows=encodeEnemies(encounters,e=>!zone.groups||warden(e)||members.some(h=>Math.abs(e.x-h.x)<1450&&Math.abs(e.y-h.y)<1000));
  const total=Math.max(1,Math.ceil(rows.length/20)),frame=++frameNumber;
  for(let part=0;part<total;part++){
    const batch=rows.slice(part*20,part*20+20);
    const chief=batch.map(r=>encounters.get(r[0])).find(e=>e&&bossOf(e));
    coop.send({kind:'world',frame,part,total,flags:worldFlags(),rows:batch,boss:chief&&[chief.id,chief.maxHP]},peer);
  }
}
function receiveWorld(packet){
  if(!Array.isArray(packet.rows)||packet.rows.length>20||!Number.isInteger(packet.frame)
    ||!Number.isInteger(packet.part)||!Number.isInteger(packet.total)||packet.total<1
    ||packet.total>64||packet.part<0||packet.part>=packet.total)return;
  if(packet.part===0)syncMap(packet.flags);
  if(packet.part===0)worldFrame={frame:packet.frame,seen:new Set(),next:0};
  if(worldFrame?.frame!==packet.frame||worldFrame.next!==packet.part)return;
  worldFrame.next++;
  const night=readWatch(packet.flags?.watch).night;
  for(const row of packet.rows){
    readEnemy(encounters,row,night);
    if(Array.isArray(row)){
      const e=encounters.get(row[0]);
      if(e&&packet.boss?.[0]===e.id&&Number.isFinite(packet.boss[1]))e.maxHP=packet.boss[1];
    }
    if(Array.isArray(row))worldFrame.seen.add(row[0]);
  }
  if(packet.part===packet.total-1){
    for(const id of encounters.keys())if(!worldFrame.seen.has(id))encounters.delete(id);
    applyWorldFlags(packet.flags);
    worldFrame=null;
  }
}
function syncMap(flags){
  if(!Object.hasOwn(zones,flags?.zone))return;
  const run=readRun(flags.run);
  const changed=flags.zone==='floes'&&(player.run?.seed!==run.seed||player.run?.depth!==run.depth);
  player.run=run;
  if(changed||player.zone!==flags.zone)travelTo(flags.zone);
}
function applyWorldFlags(flags){
  if(!flags)return;
  const stage=readRelay(flags.relay);
  if(stage>player.relay&&state==='play'){notify(steps[stage-1].result,7);sound.play('save');}
  if(!player.southern&&flags.southern&&state==='play')learnArt('rime');
  for(const key of ['western','southern','hexers'])player[key]=flags[key]===true;
  const finaleReached=player.relay===2&&stage===3;
  player.relay=stage;
  const priorWatch=player.watch;
  player.watch=readWatch(flags.watch,true);
  if(onIce()&&player.watch.marks===15&&priorWatch.marks!==15&&state==='play')learnArt('fire');
  if(onIce()&&priorWatch.night!==player.watch.night&&priorWatch.finished){
    Object.assign(player,zone.arrival);clearInputs();shots.clear();fires.length=0;
    if($('rest').open)$('rest').close();
  }
  if(onIce()&&player.watch.finished&&!priorWatch.finished&&state==='play')watchVictory();
  const previousMode=activeMode(player);
  const previousCount=player.patrol[player.zone];
  player.patrol=readPatrol(flags.patrol);
  if(previousMode!==activeMode(player)&&state==='play'){
    if(player.patrol.active)notify(patrolBrief(player),6);
    else notify(previousCount!==player.patrol[player.zone]?'Hunt complete · Collect the bounty from the fallen target.':'Hunt ended.',5);
  }
  if(previousMode!==activeMode(player)&&$('rest').open)restLabels();
  player.checkpoint=readCheckpoint(flags);
  if(Array.isArray(flags.cacheClaims))player.cacheClaims=flags.cacheClaims.filter(id=>isDrift(id)||['beacon-tent','beacon-tail'].includes(id));
  player.fire=flags.fire===true;
  player.scavenged=flags.scavenged===true;
  if(finaleReached)endStory();
}
function hostSpawn(){
  const camp=campAt(player,player);
  if(camp){
    const angle=readyTeammates().length*2.4;
    const x=camp.x+54*Math.cos(angle),y=camp.y+54*Math.sin(angle);
    if(!insideWall(x,y))return {x,y};
  }
  for(const [dx,dy] of [[-54,36],[54,36],[0,57],[-65,0],[65,0]]){
    const x=clamp(player.x+dx,55,world.width-55),y=clamp(player.y+dy,76,world.height-70);
    if(!insideWall(x,y))return {x,y};
  }
  return {x:player.x,y:player.y};
}
function sendWelcome(){
  if(state!=='play')return;
  for(const id of pendingWelcome){
    const reserved=[player.id,...readyTeammates().map(hero=>hero.heroId)];
    if(coop.send({kind:'start',id,flags:worldFlags(),spawn:hostSpawn(),host:playerSnapshot(),reserved},id)){
      pendingWelcome.delete(id);
      sendWorld(id);
      for(const [memberId,member] of party) if(memberId!==id&&member.data){
        coop.send({kind:'party-state',id:memberId,hero:member.data},id);
      }
    }
  }
}
function transmit(){
  nextPacket=now+.075;
  if(!isGuest()){
    sendWelcome();
    if(now>=nextWorldPacket){nextWorldPacket=now+.16;sendWorld();}
  }
  if(state==='play'||state==='death')coop.send({kind:'state',hero:playerSnapshot()});
}
function arriveInHostWorld(packet){
  if(typeof packet.id!=='string'||![packet.spawn?.x,packet.spawn?.y].every(Number.isFinite))return;
  coopStarted=true;
  guestId=packet.id;
  const reserved=Array.isArray(packet.reserved)?packet.reserved:[];
  const saved=book.all().find(entry=>!reserved.includes(entry.id))??null;
  guestSolo={run:readRun(saved?.run),watch:readWatch(saved?.watch),patrol:readPatrol(saved?.patrol),western:!!saved?.western,southern:!!saved?.southern,hexers:!!saved?.hexers,relay:readRelay(saved?.relay),fire:saved?.fire===true,scavenged:saved?.scavenged===true,zone:saved?.zone??'watchfire',cacheClaims:saved?.cacheClaims??[],checkpoint:readCheckpoint(saved)};
  restore(saved);
  player.relay=0;
  player.run=readRun(packet.flags?.run);
  if(Object.hasOwn(zones,packet.flags?.zone))travelTo(packet.flags.zone);
  encounters.clear();
  player.x=clamp(packet.spawn.x,49,world.width-49);
  player.y=clamp(packet.spawn.y,70,world.height-62);
  applyWorldFlags(packet.flags);
  setPartyHero('host',packet.host);
  clearInviteAddress();
  $('coop').close();
  sound.state('crossing');
  if(saved)display('play');
  else{display('customization');openCharacter('new');}
}
function receiveCoop(packet,peerId){
  if(packet.kind==='start'&&coop.role==='guest'&&!coopStarted){arriveInHostWorld(packet);return;}
  if(!coopStarted)return;
  if(isGuest()&&packet.kind==='respawn'&&state==='death'){
    player.checkpoint=readCheckpoint(packet);respawn();return;
  }
  if(isGuest()&&packet.kind==='travel'&&Object.hasOwn(zones,packet.zone)&&(packet.zone!==player.zone||packet.landing||packet.zone==='floes'&&player.run?.seed!==packet.run?.seed)){
    if($('rest').open)$('rest').close();
    if(packet.run)player.run=readRun(packet.run);
    travelTo(packet.zone);
    if(['hornbach','quay'].includes(packet.landing))Object.assign(player,checkpointPoint(packet.landing));
    return;
  }
  if(isGuest()&&packet.kind==='contact'){
    const e=encounters.get(packet.id);
    if(e&&Number.isFinite(packet.loss)&&packet.loss>0){
      const tag=['break','link','counter'].includes(packet.tag)?packet.tag:'';
      if(tag==='break')e.openUntil=now+1.25;
      if(tag==='link')e.openUntil=0;
      contact(e,packet.loss,tag,now,packet.owner===guestId);
    }
    return;
  }
  if(isGuest()&&packet.kind==='chat'&&typeof packet.id==='string'){
    appendChat(packet.id,packet.name,packet.text,packet.id===guestId);return;
  }
  if(!isGuest()&&packet.kind==='chat-request'){
    const member=party.get(peerId),text=cleanChat(packet.text);
    if(text&&member?.hero&&now>=(member.nextChat??0)){
      member.nextChat=now+.65;
      const name=member.hero.name;
      appendChat(peerId,name,text);
      coop.send({kind:'chat',id:peerId,name,text});
    }
    return;
  }
  if(isGuest()){
    if(packet.kind==='state'){setPartyHero('host',packet.hero);return;}
    if(packet.kind==='party-state'&&typeof packet.id==='string'&&packet.id!==guestId){setPartyHero(packet.id,packet.hero);return;}
    if(packet.kind==='party-left'){party.delete(packet.id);chatBubbles.delete(packet.id);return;}
    if(packet.kind==='guarded')notify(zone.groups?'Defeat both marked sentries to recover the log.':'Defeat the guards of this seal first.');
    if(packet.kind==='fuse'&&Number.isFinite(packet.delay)&&packet.delay>=.5&&packet.delay<=3)lightFuse(packet.x,packet.y,packet.delay,packet.from,false,['venom','ice','echo'].includes(packet.element)?packet.element:'fire');
    if(packet.kind==='scorch'&&state==='play'&&[packet.x,packet.y].every(Number.isFinite))hurtPlayer(enemyDamage(21),packet);
    if(packet.kind==='world'){receiveWorld(packet);return;}
  }else if(packet.kind==='state'){
    const member=setPartyHero(peerId,packet.hero);
    if(!member)return;
    member.data=packet.hero;
    coop.send({kind:'party-state',id:peerId,hero:packet.hero});
    return;
  }
  const member=party.get(isGuest()?'host':peerId);
  if(packet.kind==='effect'&&['sword','heavy','staff','dirk','shadow','ward','orb'].includes(packet.effect)){
    const id=isGuest()&&typeof packet.id==='string'?packet.id:isGuest()?'host':peerId;
    if(isGuest()&&id===guestId)return;
    const source=party.get(id)?.hero;
    if(!source)return;
    const strike=Object.hasOwn(kit,packet.effect);
    const angle=strike&&Number.isFinite(packet.angle)?packet.angle:0;
    if(strike&&distance(source,player)<350)sound.play(packet.effect);
    burst(packet.effect,source.x+(strike?Math.cos(angle)*51:0),source.y-(strike?78:39)+(strike?Math.sin(angle)*51:0),strike?.25:.6,angle);
    if(!isGuest())coop.send({kind:'effect',effect:packet.effect,angle,id:peerId});
    return;
  }
  if(!isGuest()){
    const hero=member?.hero;
    if(packet.kind==='respawn-request'&&hero?.alive===false){
      retreatParty();
      coop.send({kind:'respawn',checkpoint:player.checkpoint},peerId);
      return;
    }
    if(!hero?.alive)return;
    if(['strike','bolt'].includes(packet.kind)&&Number.isFinite(packet.dx+packet.dy)){
      const d=Math.hypot(packet.dx,packet.dy);
      if(d>.1){hero.dx=packet.dx/d;hero.dy=packet.dy/d;}
    }
    if(packet.kind==='strike'&&now>=(member.nextStrike??0)){
      const bash=packet.bash===true;
      const blade=bash?(hero.weapon==='crossbow'?crossbowBash:null):(!kit[hero.weapon].ranged?{...kit[hero.weapon],...beat(hero.weapon,packet.step,hero.rank)}:null);
      if(blade){
        member.nextStrike=now+(blade.link??blade.end)*.54;
        if(hitFrom(hero,!bash&&packet.charged===true,blade))coop.send({kind:'basic-landed'},peerId);
      }
    }
    if(packet.kind==='loot'){
      const loot=encounters.get(packet.id);
      if(loot?.drop&&distance(hero,loot)<73){
        const granted=claimDrop(loot);
        if(granted)coop.send({kind:'loot-granted',loot:granted},peerId);
      }
    }
    if(packet.kind==='seal')sealOrder(hero,peerId);
    if(packet.kind==='signal')signal(hero,packet.stage);
    if(packet.kind==='cache')claimCache(nearbyCache(hero),peerId);
    if(packet.kind==='dispatch-request'&&player.zone==='watchfire'&&distance(hero,startPoint)<75)recoverDispatch(false,peerId);
    if(packet.kind==='bolt'&&hero.weapon==='crossbow'&&now>=(member.nextStrike??0)){
      const b=beat(hero.weapon,packet.step,hero.rank);member.nextStrike=now+b.link*.58;fireShot(hero,'bolt',0,b.mult,b.final);
    }
    if(packet.kind==='technique'&&Object.hasOwn(techniques,packet.id)&&techniques[packet.id][0]<=maxGrade(hero.rank)&&now>=(member.nextMagic??0)){
      member.nextMagic=now+.22;artEffect(hero,packet.id);
      coop.send({kind:'art-show',id:packet.id,from:peerId});
    }
    if(packet.kind==='cast-quarrel'&&hero.spell==='quarrel'&&now>=(member.nextMagic??0)){
      member.nextMagic=now+.47;fireShot(hero,'skillBolt',Number.isInteger(packet.tier)?clamp(packet.tier,0,maxGrade(hero.rank)):0,1.9);
    }
    if(packet.kind==='cast-lance'&&hero.spell==='lance'&&now>=(member.nextMagic??0)){
      member.nextMagic=now+.47;fireShot(hero,'lance',Number.isInteger(packet.tier)?clamp(packet.tier,0,maxGrade(hero.rank)):0);
    }
    if(packet.kind==='rest-request'&&inRestArea(hero.x,hero.y)&&canRestTogether()){
      restAtWatchfire();coop.send({kind:'rest'});sendWorld();
    }
  }else{
    if(packet.kind==='art-show'&&packet.from!==guestId&&Object.hasOwn(techniques,packet.id)){
      const source=party.get(packet.from)?.hero;if(source)artEffect(source,packet.id);
    }
    if(packet.kind==='technique'&&Object.hasOwn(techniques,packet.id)&&party.get('host')?.hero)artEffect(party.get('host').hero,packet.id);
    if(packet.kind==='bash-impact'){
      const enemy=encounters.get(packet.id);
      if(enemy){burst('impact',enemy.viewX,enemy.viewY-50,.25);sound.play('hit');}
    }
    if(packet.kind==='enemy-swing'&&Number.isFinite(packet.angle)){
      const enemy=encounters.get(packet.id);
      if(enemy){
        swingFlash(enemy,enemy.viewX,enemy.viewY,packet.angle);
        if(distance(player,enemy)<290)sound.play('strike');
      }
    }
    if(packet.kind==='hex-hit'&&state==='play'&&[packet.x,packet.y].every(Number.isFinite))hexHit(packet);
    if(packet.kind==='hit'&&state==='play'&&[packet.x,packet.y].every(Number.isFinite))hurtPlayer(clamp(Number(packet.damage)||23,1,150),packet);
    if(packet.kind==='rest'&&state!=='death'&&inRestArea(player.x,player.y))restAtWatchfire();
    if(packet.kind==='dispatch'&&!player.scavenged){
      player.scavenged=true;notify('Company dispatch recovered');updateHud();
    }
    if(packet.kind==='loot-granted')giveLoot(packet.loot);
    if(packet.kind==='basic-landed'){impact(player,{x:player.x+player.dx*60,y:player.y+player.dy*60},player.action?.charged?6:2);recoverOnStrike();}
    if(packet.kind==='lance'&&shots.size<32){
      const shot=packet.shot;
      if([shot?.id,shot?.x,shot?.y,shot?.angle,shot?.left].every(Number.isFinite))shots.set(shot.id,{...shot});
    }
    if(packet.kind==='lance-end'){
      shots.delete(packet.id);
      if([packet.x,packet.y].every(Number.isFinite))burst('absorb',packet.x,packet.y-46,.29);
    }
  }
}
function clearInviteAddress(){
  const url=new URL(location.href);
  if(url.searchParams.has('room')){url.searchParams.delete('room');history.replaceState(null,'',url);}
}
function showHostInvite(){
  $('coop-output').value=hostInvite;
  $('output-label').hidden=false;$('coop-copy').hidden=false;
  $('coop-copy').textContent='Copy invite link';$('coop-back').textContent='Return to crossing';
  $('coop-status').textContent='Share this link for this session. New party members can join your current crossing at any time.';
}
function connectLobby(role,secret){
  $('coop-status').textContent=role==='host'?'Creating a private room…':'Connecting to the host…';
  for(const id of ['host-save-label','coop-create','input-label','coop-submit'])$(id).hidden=true;
  try{
    const active=createLinkedCoop(role,secret,{
      available(){
        if(coop!==active||role!=='host')return;
        hostInvite=createInvite(secret);
        coopStarted=true;
        if(hostHead!=='current')begin(hostHead);
        showHostInvite();
      },
      opened(id){
        if(coop!==active)return;
        if(role==='host'){
          pendingWelcome.add(id);
          sendWelcome();
        }else $('coop-status').textContent='Connected. Joining the host’s crossing…';
      },
      receive(packet,id){if(coop===active)receiveCoop(packet,id);},
      disconnected(id){
        if(coop!==active)return;
        pendingWelcome.delete(id);party.delete(id);chatBubbles.delete(id);scaleEncounters();
        coop.send({kind:'party-left',id});
      },
      closed(message){
        if(coop!==active)return;
        const inGame=coopStarted;
        const wasGuest=isGuest();
        detachCoop();
        if(inGame&&wasGuest){
          for(const id of ['rest','options','character','hero-sheet','chart','coop'])if($(id).open)$(id).close();
          guestSolo=null;
          display('title');sound.state('title');updateTitle();
          notify(message,5);
        }else if(inGame){scaleEncounters();notify(message+' Continuing solo.',5);}
        else {
          $('coop-status').textContent=message;
          $('output-label').hidden=true;$('coop-copy').hidden=true;
          $('input-label').hidden=role==='host';$('coop-submit').hidden=role==='host';
          $('host-save-label').hidden=role!=='host';$('coop-create').hidden=role!=='host';
        }
      }
    });
    coop=active;
  }catch(error){$('coop-status').textContent=error.message;}
}
function openLobby(role,secret){
  const running=role==='host'&&Boolean(hostInvite)&&coopStarted;
  if(!running)endCoop();
  $('coop-title').textContent=role==='host'?'Host a crossing':'Join a crossing';
  $('coop-input').value='';$('coop-output').value='';
  for(const id of ['output-label','coop-copy','host-save-label','coop-create','input-label','coop-submit'])$(id).hidden=true;
  $('coop-back').textContent='Back';
  $('coop').showModal();
  if(running){showHostInvite();return;}
  if(role==='host'){
    const options=$('host-save');
    options.replaceChildren();
    if(state==='play')options.add(new Option('Current crossing','current'));
    else{
      for(const entry of book.all())options.add(new Option(entry.name+' · '+camps[entry.checkpoint].name,entry.id));
      options.add(new Option('New crossing','new'));
    }
    $('host-save-label').hidden=false;$('coop-create').hidden=false;
    $('coop-status').textContent='Choose the world your party will join.';
  }else if(secret)connectLobby('guest',secret);
  else{
    $('input-label').hidden=false;$('coop-submit').hidden=false;
    $('coop-status').textContent='Open an invite link to join automatically, or paste it here.';
  }
}
$('host').addEventListener('click',()=>{sound.start();openLobby('host');});
$('join').addEventListener('click',()=>{sound.start();openLobby('guest');});
$('party-link').addEventListener('click',()=>{$('options').close();openLobby('host');});
$('stop-coop').addEventListener('click',()=>{endCoop();$('options').close();notify('Stopped hosting.');});
$('coop-create').addEventListener('click',()=>{
  const id=$('host-save').value;
  hostHead=id==='current'?'current':book.all().find(entry=>entry.id===id)??null;
  connectLobby('host',crypto.randomUUID().replaceAll('-',''));
});
$('coop-back').addEventListener('click',()=>{
  if(!hostInvite)endCoop();
  clearInviteAddress();$('coop').close();
});
$('coop').addEventListener('cancel',()=>{if(!hostInvite)endCoop();clearInviteAddress();});
$('coop-copy').addEventListener('click',async()=>{
  try{await navigator.clipboard.writeText($('coop-output').value);$('coop-copy').textContent='Copied';}
  catch{$('coop-output').focus();$('coop-output').select();}
});
$('coop-submit').addEventListener('click',()=>{
  const secret=roomFromLink($('coop-input').value);
  if(!secret){$('coop-status').textContent='Paste a complete Winter Crossing invitation link.';return;}
  connectLobby('guest',secret);
});
for(const id of ['quality','music','sound','voice']){
  const input=$(id);
  input.value=settings[id];
  input.addEventListener('input',()=>{
    settings[id]=id==='quality'?input.value:Number(input.value);
    if(id==='voice'){if(!settings.voice)narrator.pause();else narrator.volume=settings.voice;}
    sound.volume(settings.music,settings.sound);saveOptions();resize();
  });
}
const fpsControl=$('fps-toggle');
function updateFPS(){
  $('fps').hidden=!settings.fps;
  $('fps').textContent='Measuring FPS…';
  frameTime=frameCount=0;
}
fpsControl.checked=settings.fps;
fpsControl.addEventListener('change',()=>{
  settings.fps=fpsControl.checked;saveOptions();updateFPS();
});
updateFPS();
sound.volume(settings.music,settings.sound);
let artsAtlas;
const loadNames=['floes','landmarks','arts','hag-court','astrolabe','cinderkin','beacon-overview','terrain-overview','wake-sequence','effects','horde-stalker','horde-stalker-vertical','winter-bandit','winter-bandit-vertical','interaction-glint','radiant-lance','sylithia-reliquary','hag-caster','crossbow-bolt','hag-hex','spires'];
const loadedArt=new Map();
const startupLow=$('startup-low');
startupLow.checked=settings.quality==='low';
startupLow.addEventListener('change',()=>{
  settings.quality=startupLow.checked?'low':'auto';
  $('quality').value=settings.quality;
  saveOptions();resize();
});
startupLow.disabled=false;
async function loadCrossing(){
  const progress=$('asset-progress');
  progress.max=loadNames.length;progress.value=loadedArt.size;
  $('retry-load').hidden=true;
  const status=()=>$('loading').textContent='Preparing field art · '+loadedArt.size+' / '+loadNames.length;
  status();
  const field=loadNames.filter(name=>!loadedArt.has(name)).map(async name=>{
    loadedArt.set(name,await loadImage('./assets/'+name+'.webp'));
    progress.value=loadedArt.size;status();
    if(loadedArt.size===loadNames.length)$('loading').textContent='Fitting armor…';
  });
  const equipment=import('./wardrobe.mjs?v=9').then(async module=>{
    await module.load();wardrobe=module;
  });
  const results=await Promise.allSettled([...field,equipment]);
  if(results.some(result=>result.status==='rejected')){
    $('loading').textContent='Some field art could not load.';
    $('retry-load').hidden=false;
    return;
  }
  const [floes,landmarks,artEffects,courtAtlas,astrolabe,cinderkin,beaconOverview,overview,intro,visualEffects,horde,hordeVertical,bandit,banditVertical,glint,lance,reliquary,caster,bolt,hex]=loadNames.map(name=>loadedArt.get(name));
  artsAtlas=artEffects;introAtlas=intro;effectAtlas=visualEffects;
  enemyArt.horde=[horde,hordeVertical];enemyArt.bandit=[bandit,banditVertical];
  glintArt=glint;lanceArt=lance;relicArt=reliquary;
  enemyArt.court=courtAtlas;enemyArt.cinder=cinderkin;
  zoneTerrain.set('dial',Object.assign((ctx)=>ctx.drawImage(astrolabe,0,0,zones.dial.width,zones.dial.height),{release(){}}));
  enemyArt.hexer=caster;boltArt=bolt;hexArt=hex;
  zoneTerrain.set('watchfire',terrainRenderer(overview,zones.watchfire));
  zoneTerrain.set('beacon',terrainRenderer(beaconOverview,zones.beacon));
  setZone('watchfire');

  assetsReady=true;updateTitle();
  $('loading').textContent='';$('load-progress').hidden=true;
  const invite=roomFromLink(location.href);
  if(invite){
    function unlockInviteAudio(event){
      if(!event.isTrusted)return;
      sound.start();
      window.removeEventListener('pointerup',unlockInviteAudio);
      window.removeEventListener('keydown',unlockInviteAudio);
    }
    window.addEventListener('pointerup',unlockInviteAudio);
    window.addEventListener('keydown',unlockInviteAudio);
    openLobby('guest',invite);
  }
}
$('retry-load').addEventListener('click',()=>void loadCrossing());
void loadCrossing();
requestAnimationFrame(frame);
