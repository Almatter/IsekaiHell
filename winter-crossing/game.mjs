import {spriteKey,createLightPlayer,publishedProfile,localProfile,sampleClip,attackProgress,makeLightScratch,paintLight} from './light-sprites.mjs?v=11';
import {createSoundscape} from './audio.mjs?v=7';
import {clamp,loadImage,terrainRenderer,world} from './terrain.mjs?v=9';
import {armorChoices,cleanName,createSaveBook,portraits,readArmor,readCheckpoint} from './saves.mjs?v=12';
import {recolor} from './appearance.mjs?v=10';
import {createInvite,createLinkedCoop,roomFromLink} from './invites.mjs?v=7';
import {castTiming,crossbowBash,crossesContact,inArc,resolveGuard} from './combat.mjs?v=7';
import {characterGrade,fieldValues,grades,itemName,kitInventory,powerNames,protection,readStats,startingKits,statDescriptions,statNames,upgradeCost,weapons as kit} from './progression.mjs?v=9';
import {claimDrop,encodeEnemies,liveEnemy,prepareEncounters,presentEnemy,readEnemy,rollLoot} from './encounters.mjs?v=9';
import {zones} from './zones.mjs?v=9';
import {activeStatuses,statusTime,learnRanks,powerTierCost,cyclePower} from './field-magic.mjs?v=9';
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
let zone=zones.watchfire,fire=zone.fire;
const zoneTerrain=new Map();

const relicCharges=1,relicHealing=22;
const scoutStrike = {prepare:.54,contact:.73,follow:.90,end:1.25,reach:88};
const hexStrike = {prepare:.38,contact:.85,follow:1.10,end:1.48,reach:380};
const headings=[[0,1],[1,0],[0,-1],[-1,0]];
const inRestArea=(x,y)=>Math.hypot(x-fire.x,y-fire.y)<fire.radius;
const camera = {x:0,y:0,w:0,h:0,zoom:1};
const actorLayers = [];
let attackHold=null,mouseGuard=false;
const keys = new Set(), stick = {id:null,x:0,y:0};
const player = {x:startPoint.x,y:startPoint.y,hp:100,stamina:100,focus:3,id:'',name:'',armor:readArmor(),face:'000',portrait:'neutral',rank:1,renown:0,weapon:'sword',spell:'shadow',zone:'watchfire',cacheClaims:[],powerRanks:{},powerTier:0,veilKind:'',rally:0,venom:0,venomTick:0,scavenged:false,fire:false,dx:1,dy:0,crouch:false,guard:false,moving:false,action:null,step:0,walk:0,vx:0,vy:0,hurt:0,block:0,recoilX:0,recoilY:0,veil:0,reveal:0};
let encounters=prepareEncounters(new Map(),1);
const story = [
  'Someone tucked a blanket around you before the snow came. You call the roll. Only the ice answers.',
  'The last order was to hold the line until Hornbach’s Fullers reached the frozen sea. In the dark, you heard their horns. Then the Horde came out of the fog.',
  'One watchfire still burns. Somewhere under this snow, your captain has the dispatch. If you can reach the relay, Rotia will know where the line broke.'
];
const effects = [];
const shots=new Map();
const lanceReach=432;
let shotSequence=0,staffAtlas,staffSneak,staffRun,staffReaction,lanceArt,relicArt,lightBow,lightBlade,lightAction,boltArt,hexArt;
let bufferedAction=null;
let state = 'start', wake = 0, line = 0, last = performance.now(), now = 0, nextHud = 0;
let noticeUntil=0,drawTerrain,atlas,motionAtlas,introAtlas,effectAtlas,strideAtlas,guardAtlas,recoilAtlas,viewport,glintArt;
let playerArt;
const enemyArt={};
let assetsReady=false, storageOk=true, characterOrigin='new', appearanceDraft, portraitRevision=0;
let coop=null,coopStarted=false,nextPacket=0,nextWorldPacket=0,frameNumber=0,worldFrame=null;
let guestId=null,guestSolo=null,hostHead=null,hostInvite=null;
const party=new Map(),pendingWelcome=new Set();
const chatBubbles=new Map();
const chatLimit=140,chatHistoryLimit=60;
let chatSentAt=-Infinity;
let frameTime=0,frameCount=0,guardPointer=null,sprintPointer=null,hitPause=0;
let guardWalkAtlas,sprintAtlas;
const portraitImages = new Map();
const twoRowArt=new WeakSet();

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
  fps:initial?.fps===true
};
function saveOptions() { write(settingsKey,settings); }
function restSave(overrides) {
  const saved = Object.fromEntries(['id','name','armor','portrait','face','fire','rank','renown','weapon','gear','spell','scavenged','inventory','relic','kit','stats','economy','powerRanks','powerTier','zone','cacheClaims','checkpoint'].map(k=>[k,player[k]]));
  storageOk=book.save(Object.assign(saved,overrides,guestSolo));
  updateTitle();
  return storageOk;
}
function updateTitle() {
  const available=book.all();
  $('press-start').disabled=!assetsReady;
  for(const id of ['begin','host','join']) $(id).disabled=!assetsReady;
  $('resume').disabled=!assetsReady||!available.length;
  $('load').disabled=!assetsReady||!available.length;
}
function openSaves() {
  const list=$('save-list');
  list.replaceChildren();
  for(const entry of book.all()){
    const button=document.createElement('button');
    const name=document.createElement('span'), progress=document.createElement('small');
    name.textContent=entry.name;
    const where=entry.zone==='beacon'?zones.beacon.name:entry.fire?'Last Watchfire':'Fallen company';
    progress.textContent='Rank '+entry.rank+' · '+where+(entry.updatedAt?' · '+new Date(entry.updatedAt).toLocaleDateString():'');
    button.append(name,progress);
    button.onclick=()=>{$('saves').close();begin(entry);};
    list.append(button);
  }
  $('saves').showModal();
}
function setZone(id){
  zone=zones[id]??zones.watchfire;
  fire=zone.fire;world.width=zone.width;world.height=zone.height;
  const terrain=zoneTerrain.get(id)??zoneTerrain.get('watchfire');
  if(drawTerrain!==terrain)drawTerrain?.release();
  drawTerrain=terrain;
}
function travelTo(id){
  setZone(id);player.zone=id;
  Object.assign(player,zone.arrival,{action:null,vx:0,vy:0,guard:false});
  effects.length=0;shots.clear();hitPause=0;clearInputs();
  if(!isGuest())resetEncounters();
  else encounters.clear();
  notify(zone.name,3);
  updateHud();
}
function crossGate(){
  if(player.zone==='watchfire'&&!player.scavenged){notify('Recover the company dispatch before crossing.');return;}
  if(isGuest()){notify('The host leads the party to the next zone.');return;}
  if(coopStarted&&readyTeammates().some(hero=>hero.alive&&distance(hero,zone.gate)>145)){
    notify('Gather the party at the crossing.');return;
  }
  const destination=zone.destination;
  travelTo(destination);
  if(coopStarted){coop.send({kind:'travel',zone:destination});sendWorld();}
  restSave();
}
function checkpointZone(checkpoint){return checkpoint==='start'?'watchfire':checkpoint;}
function checkpointPoint(checkpoint){
  if(checkpoint==='start')return startPoint;
  const camp=zones[checkpoint].fire;
  return {x:camp.x,y:camp.y+57};
}
function retreatParty(){
  const destination=checkpointZone(player.checkpoint);
  if(destination===player.zone)return;
  travelTo(destination);
  if(coopStarted&&!isGuest()){
    restSave();
    coop.send({kind:'travel',zone:destination});
    sendWorld();
  }
}
function respawn(){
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
  const checkpoint=readCheckpoint(saved),destination=saved?.zone??'watchfire';
  setZone(destination);
  const position=checkpointZone(checkpoint)===destination?checkpointPoint(checkpoint):zone.arrival;
  Object.assign(player,{
    ...position,checkpoint,
    id:saved?.id??crypto.randomUUID(),name:'',armor:readArmor(),face:'000',portrait:'neutral',rank:1,renown:0,weapon:'sword',spell:'shadow',
    kit:'scout',gear:startingKits.scout.gear,stats:readStats(startingKits.scout.stats),inventory:kitInventory('scout'),economy:1,relic:false,
    zone:saved?.zone??'watchfire',cacheClaims:[],powerRanks:{},powerTier:0,veilKind:'',rally:0,venom:0,venomTick:0,
    scavenged:false,fire:false,dx:1,dy:0,crouch:false,guard:false,sprint:false,exhausted:false,staminaDelay:0,moving:false,action:null,step:0,walk:0,vx:0,vy:0,hurt:0,block:0,recoilX:0,recoilY:0,veil:0,reveal:0
  },saved ?? {});
  player.field=fieldValues(player.stats,player.gear);
  player.charges=player.relic?relicCharges:0;
  player.relicHits=0;player.focusHits=0;
  player.hp=maxHealth();player.stamina=player.field.stamina;player.focus=player.field.focus;
  if(resetWorld)resetEncounters();
  effects.length = 0;shots.clear();hitPause=0;
  updateAppearance();
  updateHud();
}
function isGuest(){return coopStarted&&coop?.role==='guest';}
function readyTeammates(){return [...party.values()].filter(member=>member.hero).map(member=>member.hero);}
function resetEncounters(){encounters=prepareEncounters(encounters,1+readyTeammates().length,true,player.zone);}
function scaleEncounters(){prepareEncounters(encounters,1+readyTeammates().length,false,player.zone);}
function threatened(){return [...encounters.values()].some(enemy=>liveEnemy(enemy)&&enemy.alert);}
function watchfireOccupied(){return [...encounters.values()].some(enemy=>liveEnemy(enemy)&&inRestArea(enemy.x,enemy.y));}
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
  bufferedAction=null;
  guardPointer=null;
  sprintPointer=null;
  player.guard=false;
  player.sprint=false;
  stick.id = null;
  stick.x = stick.y = 0;
  $('stick').firstElementChild.style.transform='';
}
function display(next) {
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
  sound.start();
  guestSolo=null;
  restore(saved);
  line = wake = 0;
  sound.state('crossing');
  if(trial&&!saved){display('customization');openCharacter('new');}
  else display(saved ? 'play' : 'waking');
}
function showLine(speaker,words,label='Continue') {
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
  $('objective').textContent = player.zone==='beacon'?'Broken Beacon · Search the relay line':player.fire ? 'Last Watchfire secured' : player.scavenged ? 'Reach the watchfire' : 'Recover the company dispatch';
  $('hero-name').textContent=player.name;
  $('power-hud').textContent=player.spell?grades[player.powerTier]+' · '+powerNames[player.spell]:'';
  $('next-power').hidden=player.inventory.powers.length===0;
  const conditions=activeStatuses(player);
  $('status-badge').hidden=!conditions.length;
  $('status-badge').textContent=conditions.map(([,condition])=>condition.name).join(' · ');
  $('resources').textContent = 'Rank ' + player.rank + ' · ' + player.focus + ' focus'
    +(player.focus<player.field.focus&&player.focusHits?' ('+player.focusHits+'/3)':'')+' · '+player.renown+' renown'
    +(coopStarted?' · Party '+(1+readyTeammates().length):'');
  $('relic-hud').hidden=!player.relic;
  $('relic-hud').textContent=player.charges?'Heal ready · H':player.relicHits+'/4 hits to heal · H';
  const heal=document.querySelector('[data-action=heal]'),spell=document.querySelector('[data-action=cast]');
  heal.dataset.unavailable=String(!player.relic||!player.charges);
  heal.textContent=!player.relic?'Heal · find relic':player.charges?'Heal · ready':'Heal · '+player.relicHits+'/4';
  spell.dataset.unavailable=String(!player.spell||player.focus<1);
  spell.textContent=!player.spell?'Spell · none':'Spell · '+player.focus;
  const bash=document.querySelector('[data-action=bash]');
  bash.hidden=player.weapon!=='crossbow';
  bash.dataset.unavailable=String(player.stamina<crossbowBash.cost);
  $('bash-help').hidden=bash.hidden;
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
function costume(armor,gear){
  if(trial)return {};
  const material=protection[gear]?.type;
  const dye=image=>recolor(image,armor,{material});
  if(material==='Light'&&lightBlade)return {bow:dye(lightBow),blade:dye(lightBlade),motion:dye(lightAction)};
  const recoil=recolor(recoilAtlas,armor);
  twoRowArt.add(recoil);
  return {
    idle:recolor(atlas,armor,{heroRows:true}),motion:recolor(motionAtlas,armor),stride:recolor(strideAtlas,armor),
    guard:recolor(guardAtlas,armor),recoil,
    guardWalk:recolor(guardWalkAtlas,armor),sprint:recolor(sprintAtlas,armor)
  };
}
function updateAppearance(){
  if(strideAtlas)playerArt=costume(player.armor,player.gear);
}
function makeArmorOptions(){
  for(const [part,options] of Object.entries(armorChoices)){
    const group=document.createElement('fieldset');
    const legend=document.createElement('legend');
    legend.textContent={cloak:trial?'Scarf & tabard':'Cloak',plate:'Armor',trim:'Trim'}[part];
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
      label.title=trial&&part==='plate'&&option.id==='steel'?'Original finish':option.label;
      input.setAttribute('aria-label',label.title);
      label.append(input,swatch);
      group.append(label);
    }
    $('armor-choices').append(group);
  }
}
function portraitSource(id){
  if(!portraitImages.has(id)){
    const pending=loadImage('./assets/portrait-'+id+'.webp').catch(error=>{portraitImages.delete(id);throw error;});
    portraitImages.set(id,pending);
  }
  return portraitImages.get(id);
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
  arbalist:'Draegath marksmen strike from a distance and vanish before pursuit.',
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
  const sheet=weapon==='staff'?staffAtlas:material!=='Light'?atlas:weapon==='crossbow'?lightBow:lightBlade;
  const w=sheet.width/4,h=sheet.height/4;
  const cell=document.createElement('canvas');
  cell.width=w;cell.height=h;
  cell.getContext('2d').drawImage(sheet,facing*w,0,w,h,0,0,w,h);
  output.clearRect(0,0,preview.width,preview.height);
  output.drawImage(recolor(cell,appearanceDraft.armor,{material:weapon==='staff'?'Cloth':material}),0,0,384,384);
  preview.setAttribute('aria-label',itemName(weapon)+' · '+itemName(gear)+' · '+['Front','Right','Back','Left'][facing]);
}
function setPreview(field){
  $('field-preview').hidden=!field;
  $('turn-left').hidden=$('turn-right').hidden=!field;
  if(trial)$('cycle-preview').hidden=!field;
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
  const armor=appearanceDraft.armor;
  for(const [part,value] of Object.entries(armor)){
    $('dye-'+part).textContent=trial&&part==='plate'&&value==='steel'?'Original finish':armorChoices[part].find(option=>option.id===value).label;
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
    const image=await portraitSource(id);
    if(revision!==portraitRevision||!$('character').open)return;
    const output=portrait.getContext('2d');
    output.clearRect(0,0,portrait.width,portrait.height);
    output.drawImage(recolor(image,armor,{material:'Portrait'}),0,portrait.height-image.height);
    portrait.setAttribute('aria-label',id+' hero portrait');
  }catch{
    if(revision!==portraitRevision)return;
    portrait.getContext('2d').clearRect(0,0,portrait.width,portrait.height);
    $('portrait-retry').hidden=false;
  }finally{
    if(revision===portraitRevision)portrait.setAttribute('aria-busy','false');
  }
}
$('portrait-retry').onclick=()=>void drawPortrait();
function openCharacter(origin){
  characterOrigin=origin;
  appearanceDraft={face:player.face||'000',portrait:player.portrait,armor:readArmor(player.armor),facing:0};
  $('character-title').textContent=origin==='new'?'The Survivor':'Refit armor';
  $('confirm-character').textContent=origin==='new'?'Begin crossing':'Wear this armor';
  $('cancel-character').hidden=origin==='new'&&coopStarted;
  $('cancel-character').textContent=origin==='new'?'Title':'Cancel';
  $('character-name').value=player.name;
  $('character-name').setCustomValidity('');
  if(trial){
    $('class-label').hidden=origin!=='new';
    features.forEach((id,i)=>{
      const el=$(id);el.replaceChildren();
      wardrobe.palettes[i].forEach((name,j)=>el.add(new Option(name,j)));
      el.value=appearanceDraft.face[i];
    });
  }
  $('creator-tabs').hidden=origin!=='new';
  const form=$('character-form');
  form.elements.namedItem('portrait').value=appearanceDraft.portrait;
  for(const [part,value] of Object.entries(appearanceDraft.armor))form.elements.namedItem(part).value=value;
  if(origin==='new'){
    $('kit-select').value='scout';
    if(trial)resetTrialEquipment();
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
  $('kit-summary').textContent=trial?[lore[$('kit-select').value],lore[selected.gear],lore[selected.weapon], 'Power · '+powerNames[selected.spell]].join('\n'):itemName(selected.weapon)+' · '+itemName(selected.gear)+' · '+powerNames[selected.spell];
  $('training-summary').textContent=statDescriptions[$('training-select').value];
}
$('kit-select').addEventListener('change',()=>{
  if(trial)resetTrialEquipment();
  $('training-select').value=startingKits[$('kit-select').value].training;
  updateKitSummary();
  if(wardrobe)void drawPortrait();
  setPreview(true);
});
if(trial){
  for(const [key,value] of Object.entries(startingKits))$('class-look').add(new Option(value.name,key));
  $('class-look').onchange=()=>{
    $('kit-select').value=$('class-look').value;
    resetTrialEquipment();
    $('training-select').value=startingKits[$('kit-select').value].training;
    updateKitSummary();void drawPortrait();
  };
  for(const id of features)$(id).onchange=()=>{
    appearanceDraft.face=features.map(key=>$(key).value).join('');
    void drawPortrait();
  };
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
    player.powerTier=0;
    player.stats=trainedStats(chosen);
    player.field=fieldValues(player.stats,player.gear);
    player.hp=player.field.health;player.stamina=player.field.stamina;player.focus=player.field.focus;
  }
  updateAppearance();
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
  shadow:'Break pursuit and hide from the stalkers.',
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
  fillEquipment('spell',player.inventory.powers,player.spell,true);
  $('weapon-art').dataset.icon=player.weapon;
  $('spell-art').dataset.icon=player.spell||'none';
  $('gear-art').dataset.icon=player.gear;
  const armor=protection[player.gear],blade=kit[player.weapon];
  $('weapon-note').textContent=(blade.damage+(blade.ranged?player.field.ranged:player.field.melee))+(blade.ranged?' bolt damage':' melee damage')+' · '+blade.cost+' stamina';
  if(blade.ranged)$('weapon-note').textContent+=' · Bash '+(crossbowBash.damage+player.field.melee)+' damage / '+crossbowBash.cost+' stamina';
  $('spell-note').textContent=powerDesc[player.spell]??'Equip a power from your own inventory.';
  const level=player.powerRanks[player.spell]??0,cost=powerTierCost(level);
  $('power-upgrade').hidden=!player.spell;
  $('power-upgrade').textContent=Number.isFinite(cost)?'Unlock '+grades[level+1]+' · '+cost+' renown':'B grade unlocked';
  $('power-upgrade').disabled=player.renown<cost;
  $('gear-note').textContent=armor.type+' armor · '+player.field.health+' HP · Scales with '+armor.stat;
  if(trial){
    $('gear-note').textContent+=' · '+lore[player.gear];
    $('weapon-note').textContent+=' · '+lore[player.weapon];
  }
  const next=Math.min(...statNames.map(name=>upgradeCost(player.stats[name])));
  $('rest-info').textContent=player.renown+' renown'+(Number.isFinite(next)?' · Train an attribute from '+next+' renown':' · All attributes at grade A');
}
function drawStatusList(){
  const descriptions=activeStatuses(player).map(([id,status])=>[status.name,status.detail+' · '+Math.ceil(statusTime(player,id))+' s']);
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
      player.field=fieldValues(player.stats,player.gear);
      player.hp+=player.field.health-before.health;
      player.stamina+=player.field.stamina-before.stamina;
      player.focus+=player.field.focus-before.focus;
      restLabels();updateHud();drawSheet();sound.play('save');
    });
    row.append(title,desc,button);list.append(row);
  }
  const powerInfo=player.spell==='lance'?values.spellDamage+' damage at range · 1 focus':player.spell
    ?powerDesc[player.spell]+' '+({shadow:4.5,ward:8,orb:11,rally:7}[player.spell]*values.duration*(1+.25*player.powerTier)).toFixed(1)+' s · 1 focus':'Choose a learned power at the watchfire.';
  sheetDefinition('sheet-loadout',[
    [itemName(player.weapon),(kit[player.weapon].damage+(kit[player.weapon].ranged?values.ranged:values.melee))+' damage · '+kit[player.weapon].cost+' stamina per strike'],
    [armor.name,armor.type+' · '+values.health+' max HP · Scales with '+armor.stat],
    [powerNames[player.spell]??'No power equipped',powerInfo]
  ]);
  const listItems=items=>items.map(itemName).join(' · ')||'None';
  sheetDefinition('sheet-inventory',[
    ['Weapons',listItems(player.inventory.weapons)],['Armor',listItems(player.inventory.armor)],
    ['Powers',player.inventory.powers.map(id=>powerNames[id]+' · '+grades[player.powerRanks[id]??0]).join(' / ')||'None'],['Sylithia’s field reliquary',player.relic?player.charges+'/'+relicCharges+' charge · '+relicHealing+' HP · Refill with four landed strikes or rest':'Look for Church supplies near the fallen company or the watchfire.']
  ]);
  sheetDefinition('sheet-skills',[
    ['Weapon training · '+grades[player.stats.Strength],'Time the windup and face your target.'],
    ...(player.weapon==='crossbow'?[['Crossbow bash','Press F or tap Bash at close range. '+(crossbowBash.damage+values.melee)+' damage · '+crossbowBash.cost+' stamina.']]:[]),
    ['Guard · '+grades[player.stats.Vitality],'Hold right click or the on-screen guard button. A normal stalker strike costs '+Math.max(8,29-values.guardDiscount)+' stamina to block.'],
    ['Quiet Step · '+grades[player.stats.Precision],'Crouch to reduce detection.'],
    ['Sprint · '+grades[player.stats.Speed],'Hold Shift or the on-screen Sprint button. Costs 25 stamina per second.'],
    ['Dodge · '+grades[player.stats.Speed],'Dodge in your current facing direction. Costs '+values.dodgeCost+' stamina.']
  ]);
  $('sheet-context').textContent=$('rest').open?'Spend personal renown here. Rest and save to keep these changes.':'Train attributes and change equipment at the Last Watchfire.';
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
  return zone.caches.find(cache=>!player.cacheClaims.includes(cache.id)&&distance(who,cache)<70);
}
function claimCache(cache,peer){
  if(!cache||player.cacheClaims.includes(cache.id))return;
  player.cacheClaims.push(cache.id);
  const loot={renown:0,item:cache.item};
  if(peer)coop.send({kind:'loot-granted',loot},peer);
  else giveLoot(loot);
  restSave();
}
function interaction() {
  if(distance(player,zone.gate)<76)return 'gate';
  if(nearbyCache(player))return 'cache';
  if(!player.relic&&((player.zone==='watchfire'&&distance(player,relicSupply)<59)||(player.fire&&distance(player,fire)<98)))return 'relic';
  if(distance(player,fire)<90) return 'watchfire';
  if(player.zone==='watchfire'&&!player.scavenged && distance(player,startPoint)<68) return 'dispatch';
  if(nearestDrop(player)) return 'drop';
  return null;
}
function interact() {
  if (state!=='play'||$('rest').open||$('options').open) return;
  const kind=interaction();
  if(kind==='gate'){crossGate();return;}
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
    player.relic=true;player.charges=relicCharges;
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
  const renown=Number.isInteger(loot.renown)?clamp(loot.renown,0,48):0;
  player.renown=Math.min(9999,player.renown+renown);
  const item=loot.item;
  let found='';
  const category=Object.hasOwn(kit,item)?'weapons':Object.hasOwn(protection,item)?'armor':Object.hasOwn(powerNames,item)?'powers':null;
  if(category){
    const owned=player.inventory[category];
    if(!owned.includes(item)){owned.push(item);found=itemName(item);}
  }
  const message=[renown?renown+' renown':'',found].filter(Boolean).join(' · ');
  if(message){sound.play('panel');notify('Recovered '+message);updateHud();if(found)restSave();}
}
function recoverDispatch(announce=true,claimant){
  if(player.scavenged)return;
  player.scavenged=true;
  if(claimant)coop.send({kind:'loot-granted',loot:{renown:0,item:'heavy'}},claimant);
  else giveLoot({renown:0,item:'heavy'});
  if(coopStarted)coop.send({kind:'dispatch'});
  if(!announce){notify('Company dispatch recovered');updateHud();return;}
  display('dispatch');
  showLine('Dispatch to Hornbach','The Horde breached the western watch line. Relight the relay so the Queen’s Fullers can find safe ice. A Steibach watch blade lies beside the sealed orders.');
}
function canAct(){
  return state==='play'&&!['rest','options','character','hero-sheet','chart','coop'].some(id=>$(id).open);
}
function changePower(step){
  const selected=cyclePower(player.inventory.powers,player.powerRanks,player.spell,player.powerTier,step);
  if(!selected)return;
  player.spell=selected.id;player.powerTier=selected.tier;
  updateHud();notify(grades[player.powerTier]+' · '+powerNames[player.spell]);
}
function pressAttack(pointer){
  if(!canAct())return;
  const prior=player.action;
  action('attack');
  if(!prior&&player.action?.kind==='attack'&&!kit[player.weapon].ranged){
    attackHold=pointer;player.action.holding=true;player.action.held=0;
  }
}
function releaseAttack(pointer){
  if(attackHold!==pointer)return;
  attackHold=null;
  const attack=player.action;
  if(!attack?.holding)return;
  attack.holding=false;
  if(attack.held>=.42&&player.stamina>=14){player.stamina-=14;attack.charged=true;}
  else if(attack.held>=.42)notify('Low stamina · Releasing a standard strike.');
}
function action(kind) {
  if(!canAct())return;
  if(kind==='bash'&&player.weapon!=='crossbow')return;
  if(kind==='cast'&&!player.spell){notify('This hero has no power equipped.');return;}
  if(kind==='cast'&&player.focus<1){notify('Out of focus · Land three basic strikes to refill one.');return;}
  if(kind==='heal'&&(!player.relic||!player.charges||player.hp>=maxHealth())){
    notify(!player.relic?'Recover Sylithia’s reliquary to heal.':!player.charges?'Heal is empty · Land four basic strikes to refill it.':'Health is full.');
    return;
  }
  if(player.action||player.hurt>.11||player.block>0){
    if(['attack','bash','cast','dodge','heal'].includes(kind))bufferedAction={kind,expires:now+.30};
    return;
  }
  if(kind==='heal'){
    player.charges--;player.relicHits=0;player.hp=Math.min(maxHealth(),player.hp+relicHealing);
    burst('ward',player.x,player.y-44,.55);sound.play('save');updateHud();return;
  }
  if(kind==='crouch' && !player.action) { player.crouch=!player.crouch;updateHud();return; }
  if(player.guard&&kind!=='dodge'){notify('Release Guard to attack or cast.');return;}
  const strike=kind==='attack'||kind==='bash';
  const blade=kind==='bash'?crossbowBash:kit[player.weapon];
  if((strike&&player.stamina<blade.cost)||(kind==='dodge'&&player.stamina<player.field.dodgeCost)){
    notify('Not enough stamina.');return;
  }
  if(strike){
    player.stamina-=blade.cost;
    const heading=direction(player);
    const [dx,dy]=headings[heading];
    player.dx=dx;player.dy=dy;
    player.action={kind,t:0,heading};
  }
  if(kind==='dodge'&&player.stamina>=player.field.dodgeCost){
    player.stamina-=player.field.dodgeCost;
    player.crouch=false;
    const heading=direction(player);
    const [x,y]=headings[heading];
    player.guard=false;
    player.action={kind,t:0,heading,x,y};
    sound.play('dodge');
  }
  if(kind==='cast'&&player.spell&&player.focus>0){
    player.focus--;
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
function strikeEnemy(scout,amount,source,charged=false){
  if(scout.hp<=0) return;
  scout.hp=Math.max(0,scout.hp-Math.max(1,Math.round(amount*(1-(scout.defense??0)))));
  recoil(scout,source,charged?.49:.36,charged?376:235);
  scout.vx=scout.vy=0;scout.swing=-1;scout.recover=.14;
  scout.alert=scout.hp>0;
  if(!scout.hp){scout.drop=true;scout.loot=rollLoot(scout);scout.dead=.31;scout.recover=0;}
  const direction=Math.atan2(scout.y-source.y,scout.x-source.x);
  burst('impact',scout.x-Math.cos(direction)*17,scout.y-50-Math.sin(direction)*17,.25,direction);
  if(!coopStarted)hitPause=.041;
  sound.play('hit');
}
function hexHit(source){
  if(hurtPlayer(11,source))player.venom=Math.max(player.venom,5);
}
function hurtPlayer(amount,source,pierce=false){
  if(!pierce&&player.action?.kind==='dodge'&&player.action.t<player.field.dodgeWindow) return;
  const result=pierce?{cost:0,blocked:false,broken:false}:resolveGuard(player,source,amount);
  player.stamina-=result.cost;
  if(result.blocked){
    player.block=.23;
    recoil(player,source,.13,91);
    burst('absorb',player.x+player.dx*22,player.y-57+player.dy*22,.23);
    sound.play('block');
    if(!coopStarted)hitPause=.043;
    updateHud();
    return;
  }
  if(result.broken){player.guard=false;notify('Guard broken');}
  if(!pierce&&player.veil>0&&player.veilKind==='ward') { player.veil=0; amount=Math.ceil(amount*(.25-.04*(player.wardPower??0)));burst('absorb',player.x,player.y-40,.40); }
  player.hp=Math.max(0,player.hp-amount);
  recoil(player,source,result.broken?.49:.36,209);
  player.action=null;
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
    const checkpoint=player.checkpoint==='start'?'the fallen company':zones[player.checkpoint].name;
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
  const blade=bash?crossbowBash:kit[player.weapon];
  if(current.holding){
    current.held+=dt;current.t=Math.min(blade.windup-.035,current.t+dt);return;
  }
  const before=current.t;
  current.t+=dt;
  if(current.kind==='dodge') {
    if(current.t<.28) move(player,current.x*390*player.field.pace*dt,current.y*390*player.field.pace*dt);
    if(current.t>.36) player.action=null;
  } else if(current.kind==='attack'||bash){
    if(!blade.ranged&&current.t>blade.windup-.09&&current.t<blade.windup+.09)move(player,player.dx*(current.charged?147:95)*dt,player.dy*(current.charged?147:95)*dt);
    if (crossesContact(before,current.t,blade.windup)) {
      sound.play('strike');
      const angle=Math.atan2(player.dy,player.dx);
      if(blade.ranged){
        if(isGuest())coop.send({kind:'bolt'});
        else fireShot(player,'bolt');
      }else{
        const effect=current.charged?'heavy':player.weapon;
        if(!bash)burst(effect,player.x+player.dx*51,player.y-35+player.dy*51,current.charged?.42:.25,angle);
        if(coopStarted){
          if(!bash)coop.send({kind:'effect',effect,angle});
          if(isGuest())coop.send({kind:'strike',charged:current.charged===true,bash});
        }
        if(!isGuest()&&hitFrom(player,current.charged,blade))recoverOnStrike();
      }
    }
    if(current.t>=blade.end+(current.charged?.16:0)) player.action=null;
  } else {
    if(current.t>=castTiming.windup&&!current.trigger){
      current.trigger=true;
      const {spell,tier}=current,duration=player.field.duration*(1+.25*tier);
      if(spell==='lance'){
        if(isGuest())coop.send({kind:'cast-lance',tier});
        else fireShot(player,'lance',tier);
      }else if(spell==='orb'){
        player.reveal=11*duration;
      }else if(spell==='rally'){
        player.rally=7*duration;
      }else{
        player.veilKind=spell;player.veil=(spell==='ward'?8:4.5)*duration;player.wardPower=tier;
      }
      if(spell!=='lance'){
        const effect=spell==='rally'?'ward':spell;
        burst(effect,player.x,player.y-42,.63);
        if(coopStarted)coop.send({kind:'effect',effect,angle:0});
      }
      if(spell==='shadow'&&!isGuest()&&!readyTeammates().length){
        for(const enemy of encounters.values()){
          enemy.alert=false;enemy.swing=-1;enemy.recover=.4;
        }
      }
    }
    if(current.t>=castTiming.end) player.action=null;
  }
}
function fireShot(source,kind,tier=0){
  if(shots.size>=32)return;
  const angle=Math.atan2(source.dy,source.dx);
  const shot={id:++shotSequence,x:source.x+Math.cos(angle)*32,y:source.y+Math.sin(angle)*32,angle,kind,owner:source.id,left:kind==='bolt'?345:kind==='hex'?455:lanceReach,damage:kind==='bolt'?kit.crossbow.damage+source.field.ranged:kind==='hex'?11:source.field.spellDamage+6*tier};
  shots.set(shot.id,shot);
  if(coopStarted)coop.send({kind:'lance',shot});
}
function updateLances(dt){
  for(const shot of shots.values()){
    const advance=Math.min(shot.left,(shot.kind==='bolt'?600:shot.kind==='hex'?325:470)*dt);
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
          strikeEnemy(target,shot.damage,shot);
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
    if(liveEnemy(enemy)&&inArc(who,enemy,blade.reach+(charged?16:0),who.field.arc)){
      strikeEnemy(enemy,(blade.damage+who.field.melee)*(charged?1.65:1),who,charged);landed=true;
      if(blade===crossbowBash&&coopStarted)coop.send({kind:'bash-impact',id:enemy.id});
    }
  }
  return landed;
}
function recoverOnStrike(){
  if(player.focus<player.field.focus&&++player.focusHits>=3){
    player.focus++;player.focusHits=0;
  }
  if(player.relic&&!player.charges&&++player.relicHits>=4){
    player.charges=1;player.relicHits=0;
  }
  updateHud();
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
  if(target&&!scout.alert){
    const dot=(target.x-scout.x)*scout.dx+(target.y-scout.y)*scout.dy;
    const sight=(target.crouch?94:scout.type==='hexer'?310:183)*target.field.sight;
    if(gap<58||(gap<sight&&dot>gap*.18)){
      scout.alert=true;
      if(distance(player,scout)<285){sound.play('alert');notify(scout.type==='horde'?'The Horde stalker noticed movement':'The bandit spotted movement');}
    }
  }
  const caster=scout.type==='hexer',attack=caster?hexStrike:scoutStrike;
  if(scout.alert&&gap>(caster?500:360))scout.alert=false;
  scout.recover=Math.max(0,scout.recover-dt);
  if(scout.swing>=0) {
    const before=scout.swing;
    scout.swing+=dt;
    if(!caster&&scout.swing>=attack.prepare&&scout.swing<attack.follow){
      const speed=scout.swing<attack.contact?114:46;
      move(scout,scout.dx*speed*dt,scout.dy*speed*dt);
    }
    if(crossesContact(before,scout.swing,attack.contact)){
      if(caster){fireShot(scout,'hex');sound.play('spell');return;}
      const angle=Math.atan2(scout.dy,scout.dx);
      burst('heavy',scout.x+scout.dx*45,scout.y-38+scout.dy*45,.24,angle);
      sound.play('strike');
      if(coopStarted)coop.send({kind:'enemy-swing',id:scout.id,angle});
      for(const victim of targets){
        if(!inArc(scout,victim,scoutStrike.reach,.59))continue;
        if(victim===player){if(player.hp>0)hurtPlayer(23,scout);}
        else coop.send({kind:'hit',x:scout.x,y:scout.y},victim.id);
      }
    }
    if(scout.swing>=attack.end){scout.swing=-1;scout.recover=caster?.65:.20;}
    return;
  }
  if(scout.hurt>0 || scout.recover>0) return;
  if(scout.alert && target && gap<(caster?350:81) && gap>1) {
    scout.dx=(target.x-scout.x)/gap;scout.dy=(target.y-scout.y)/gap;
    scout.vx=scout.vy=0;scout.swing=0;sound.play('alert');return;
  }
  const route=scout.route;
  const goal=scout.alert&&target ? target : {x:route[scout.patrol][0],y:route[scout.patrol][1]};
  const d=distance(scout,goal);
  if(d<8 && !scout.alert){scout.patrol=(scout.patrol+1)%route.length;return;}
  if(d<1) return;
  const rate=scout.alert?139:71;
  const damping=1-Math.exp(-10*dt);
  scout.vx+=((goal.x-scout.x)/d*rate-scout.vx)*damping;
  scout.vy+=((goal.y-scout.y)/d*rate-scout.vy)*damping;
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
      if(player.zone==='beacon'&&!enemy.alert&&enemy.swing<0&&!enemy.hurt&&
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
  const directed=n>.10&&!player.action&&player.hurt<=0&&player.block<=0;
  player.guard=!player.action&&player.hurt<=0&&player.stamina>=12&&(mouseGuard||guardPointer!==null);
  const sprintHeld=keys.has('ShiftLeft')||keys.has('ShiftRight')||sprintPointer!==null;
  if(!sprintHeld)player.exhausted=false;
  player.sprint=directed&&sprintHeld&&!player.guard&&!player.exhausted&&player.stamina>=8;
  if(player.sprint)player.crouch=false;
  if(directed){player.dx=x/Math.min(n,1);player.dy=y/Math.min(n,1);}
  const rigMotion=wardrobe??(arbalistRig&&defaultArbalist(player)?arbalistModule:null);
  const walkSpeed=rigMotion?rigMotion.arbalistWalkSpeed(direction(player),arbalistMotion):196;
  const pace=player.guard?(rigMotion?.arbalistGuardSpeed??74):player.crouch?(rigMotion?.arbalistCrouchSpeed??95):player.sprint?286:walkSpeed;
  const speed=directed?pace*player.field.pace:0;
  const response=1-Math.exp(-18*dt);
  player.vx+=(x*speed-player.vx)*response;
  player.vy+=(y*speed-player.vy)*response;
  if(player.action||player.hurt>0||player.block>0)player.vx=player.vy=0;
  const fromX=player.x,fromY=player.y;
  move(player,player.vx*dt,player.vy*dt);
  const travel=Math.hypot(player.x-fromX,player.y-fromY);
  player.moving=travel>dt*13;
  if(player.moving){
    player.walk+=travel/(player.guard?68:player.crouch?85:player.sprint?146:116);
    player.step+=travel;
    if(player.step>=103){
      player.step%=103;
      if(!player.crouch&&!player.guard)sound.play(player.y>730?'snow':'step');
    }
  }
  player.staminaDelay=Math.max(0,player.staminaDelay-dt);
  if(player.sprint&&travel>dt*13){
    player.stamina=Math.max(0,player.stamina-25*dt);
    player.staminaDelay=.46;
    if(player.stamina<8){player.exhausted=true;player.sprint=false;}
  }
  if(!player.sprint&&!player.action&&!player.block&&player.hurt<=0&&!player.staminaDelay) player.stamina=Math.min(player.field.stamina,player.stamina+(player.guard?8:32)*(player.rally>0?1.55:1)*dt);
  updateAction(dt);
  if(bufferedAction&&!player.action&&player.hurt<=.11&&!player.block){
    const {kind,expires}=bufferedAction;bufferedAction=null;
    if(now<=expires)action(kind);
  }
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
    if(kind) $('interact').textContent={watchfire:watchfireOccupied()?'Watchfire occupied':zone.name+' camp',gate:'Travel to '+zones[zone.destination].name,cache:'Open supply cache',dispatch:'Recover dispatch',drop:'Loot remains',relic:'Recover Church reliquary'}[kind];
    sound.state(threatened()?'battle':'crossing');
  }
}

function direction(who) {
  if(Math.abs(who.dx)>Math.abs(who.dy)) return who.dx>0?1:3;
  return who.dy>0?0:2;
}
function poseSource(image,row,col,options={}) {
  const rows=options.rows??(twoRowArt.has(image)?2:4);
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
  const blend=clamp((fraction-.58)/.42,0,1);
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
const lightScratch=makeLightScratch();
let lightRig=createLightPlayer(null);
let lightRevision=0;
let arbalistModule,arbalistRig,arbalistMotion;
const arbalistVisuals=new WeakMap();
const arbalistShotOffsets=new WeakMap();
const snow=createIceDrift();
if(new URLSearchParams(location.search).get('rig')==='1'){
  void import('./arbalist-rig.mjs?v=11').then(async module=>{
    arbalistRig=await module.loadArbalist();
    arbalistModule=module;arbalistMotion=module.savedMotion();
    window.addEventListener('storage',event=>{
      if(event.key===module.motionKey||event.key===null)arbalistMotion=module.savedMotion();
    });
  }).catch(error=>console.warn('The arbalist experiment fell back to sprite art.',error));
}
async function reloadLightProfile(){
  const revision=++lightRevision;
  const saved=localProfile(getStorage())??await publishedProfile();
  if(revision===lightRevision)lightRig=createLightPlayer(saved);
}
window.addEventListener('storage',event=>{if(event.key===spriteKey||event.key===null)void reloadLightProfile();});
void reloadLightProfile();
function defaultArbalist(who){
  return who?.weapon==='crossbow'&&protection[who.gear]?.type==='Light'&&
    who.armor?.cloak==='glacier'&&who.armor?.plate==='steel'&&who.armor?.trim==='brass';
}
function drawArbalist(who,d,x,y,opts){
  if(!arbalistRig)return false;
  const attack=who.action,aiming=attack?.kind==='attack';
  const action=attack?.kind==='bash'||attack?.kind==='cast'?attack.kind:undefined;
  if(state!=='play'||!defaultArbalist(who)||
    who.alive===false||(who===player&&!who.hp)||(who.hurt>0&&!who.block)||
    (attack&&!aiming&&!action)){
    arbalistVisuals.delete(who);return false;
  }
  let visual=arbalistVisuals.get(who);
  if(!visual){visual=arbalistModule.createRigVisual(arbalistRig);arbalistVisuals.set(who,visual);}
  const {windup,end}=action==='bash'?crossbowBash:action==='cast'?castTiming:kit.crossbow;
  const heading=attack?.heading??d;
  arbalistModule.sampleArbalist(arbalistRig,visual,{x,y,now,heading,aiming,action,sprint:who.sprint,
    crouch:who.crouch,guard:who.guard,block:who.block,attack:attack?.t,windup,end},arbalistMotion);
  if(who!==player&&settings.quality==='low')arbalistModule.paintArbalistCrowd(ctx,arbalistRig,visual,x,y,now,opts);
  else arbalistModule.paintArbalist(ctx,arbalistRig,visual,x,y,opts);
  return true;
}
function lightHero(who,d,x,y,opts){
  if(drawArbalist(who,d,x,y,opts))return;
  const art=who===player?playerArt:who.art;
  const height=arbalistRig&&defaultArbalist(who)?arbalistModule.arbalistHeight:138;
  const weapon=who.weapon==='crossbow'?'bow':'blade',attack=who.action;
  let mode='idle',progress=0,loop=false,modifiers=opts;
  const fallen=who===player&&!who.hp;
  if(fallen||who.hurt>0)modifiers={...opts,twist:fallen?1.45:-.18};
  else if(attack?.kind==='attack'){
    const blade=kit[who.weapon],heading=attack.heading??d;
    const clip=lightRig.clip(weapon,'attack',heading);
    const progress=attackProgress(clip,attack.t,blade.windup,blade.end+(attack.charged?.16:0));
    paintLight(ctx,lightScratch,lightRig,art,sampleClip(clip,progress,false),x,y,height,opts);
    return;
  }else if(attack?.kind==='bash'){
    mode='idle';
    const t=attack.t/crossbowBash.end;
    modifiers={...opts,twist:Math.sin(t*Math.PI*2)*(d===3?.23:-.23)};
  }else if(attack?.kind==='dodge') {mode='dodge';progress=attack.t/.36;}
  else if(attack?.kind==='cast') {mode='cast';progress=attack.t/castTiming.end;}
  else if(who.guard)mode=who.moving?'guardWalk':'guard';
  else if(who.crouch)mode=who.moving?'sneak':'crouch';
  else if(who.moving)mode=who.sprint?'sprint':'walk';
  const clip=lightRig.clip(weapon,mode,d);
  if(['walk','sprint','sneak','guardWalk'].includes(mode)){
    progress=who.walk*.65/clip.duration;loop=true;
  }
  paintLight(ctx,lightScratch,lightRig,art,sampleClip(clip,progress,loop),x,y,height,modifiers);
}
function hero(who=player){
  const other=who!==player;
  const art=other?who.art:playerArt;
  if(!trial&&who.weapon==='staff'&&!art.staff){
    const dye=image=>recolor(image,who.armor,{material:'Cloth'});
    art.staff={idle:dye(staffAtlas),sneak:dye(staffSneak),run:dye(staffRun),reaction:dye(staffReaction)};
  }
  const x=other?who.viewX:who.x,y=other?who.viewY:who.y;
  if(!other&&['waking','intro','reveal','customization'].includes(state)){
    const key=state==='waking'?(wake<.52?0:1):state==='intro'?1:state==='reveal'&&wake<.48?2:3;
    actorFrame(introAtlas,0,key,x,y,143,{rows:1});
    return;
  }
  const d=direction(who);
  const alpha=((who.veil>0&&who.veilKind==='shadow')||who.hidden) ? .49 : 1;
  const opts={alpha};
  if(other||state==='play')heroAura(who,x,y);
  if(wardrobe)wardrobe.draw(ctx,who,x,y,d,alpha,now,other?who.art:player);
  else if(protection[who.gear]?.type==='Light')lightHero(who,d,x,y,opts);
  else if(!other&&state==='death'){
    if(who.weapon==='staff')actorFrame(art.staff.reaction,3,d,x,y,143,opts);
    else actorFrame(art.idle,2,0,x,y,143,opts);
  }else if(who.weapon==='staff'){
    const action=who.action?.kind,time=who.action?.t??0;
    if(who.hurt>0||who.block>0)timedPoses(x,y,143,[[0,art.staff.reaction,2,d],[.24,art.staff.idle,who.guard?3:0,d]],.36-who.hurt,opts);
    else if(action==='dodge'){
      const heading=who.action.heading??d;
      timedPoses(x,y,143,[[0,art.staff.sneak,0,heading],[.045,art.staff.sneak,3,heading],[.25,art.staff.run,1,heading],[.33,art.staff.idle,0,heading]],time,opts);
    }else if(action==='cast'){
      timedPoses(x,y,143,[[0,art.staff.reaction,0,d],[.205,art.staff.reaction,1,d],[.39,art.staff.idle,0,d]],time,opts);
    }else if(action==='attack'){
      const heading=who.action.heading??d,contact=kit.staff.windup;
      timedPoses(x,y,143,[[0,art.staff.idle,3,heading],[contact-.035,art.staff.idle,2,heading],[contact+.14,art.staff.idle,0,heading]],time,opts);
    }else if(who.guard&&who.moving)cycle(art.staff.idle,[[3,d],[1,d],[3,d],[0,d]],who.walk*3,x,y,143,opts);
    else if(who.guard)actorFrame(art.staff.idle,3,d,x,y,143,opts);
    else if(who.crouch&&who.moving)cycle(art.staff.sneak,[[1,d],[0,d],[2,d],[0,d]],who.walk*4,x,y,143,opts);
    else if(who.crouch)actorFrame(art.staff.sneak,0,d,x,y,143,opts);
    else if(who.sprint&&who.moving)cycle(art.staff.run,[[0,d],[1,d],[2,d],[3,d]],who.walk*4,x,y,143,opts);
    else if(who.moving)cycle(art.staff.idle,[[1,d],[0,d]],who.walk*3,x,y,143,opts);
    else actorFrame(art.staff.idle,0,d,x,y,143,opts);
  }else if(who.block>0){
    timedPoses(x,y,143,[[0,art.recoil,1,d],[.145,art.guard,3,d]],.23-who.block,opts);
  }else if(who.hurt>0){
    const tilt=Math.sin(Math.min(1,who.hurt/.36)*Math.PI)*who.dx*.12;
    actorFrame(art.recoil,0,d,x,y,143,{...opts,twist:tilt});
  }else if(who.action?.kind==='attack'){
    const {windup,end}=kit[who.weapon],t=who.action.t??0;
    const heading=who.action.heading??d;
    timedPoses(x,y,143,[
      [0,art.idle,0,heading],[.13,art.guard,0,heading],
      [windup-.022,art.guard,1,heading],[windup+.105,art.guard,2,heading],[end-.075,art.idle,0,heading]
    ],t,opts);
  }else if(who.action?.kind==='dodge'){
    const heading=who.action.heading??d;
    timedPoses(x,y,143,[[0,art.motion,0,heading],[.061,art.motion,3,heading],[.247,art.stride,1,heading],[.335,art.idle,0,heading]],who.action.t??.13,opts);
  }else if(who.guard){
    if(who.moving)cycle(art.guardWalk,[[0,d],[1,d],[2,d],[3,d]],who.walk*4,x,y,143,opts);
    else actorFrame(art.guard,3,d,x,y,143,opts);
  }else if(who.moving){
    const frames=who.crouch?[[1,d],[0,d],[2,d],[0,d]]:[[0,d],[1,d],[2,d],[3,d]];
    cycle(who.crouch?art.motion:who.sprint?art.sprint:art.stride,frames,who.walk*4,x,y,143,opts);
  }else{
    actorFrame(who.crouch?art.motion:art.idle,0,d,x,y,143,opts);
  }
  if(other){
    ctx.save();ctx.font='600 13px system-ui';ctx.textAlign='center';ctx.lineWidth=3;
    ctx.strokeStyle='#091221';ctx.fillStyle='#c5daff';
    const nameY=y-(trial?164:arbalistRig&&defaultArbalist(who)?162:137);
    ctx.strokeText(who.name,x,nameY);ctx.fillText(who.name,x,nameY);ctx.restore();
  }
}
function enemy(scout){
  if(scout.type==='hexer'){
    const x=isGuest()?scout.viewX:scout.x,y=isGuest()?scout.viewY:scout.y,d=direction(scout),art=enemyArt.hexer;
    if(!scout.hp){actorFrame(art,1,d,x,y,136,{alpha:scout.drop?.76:.45,twist:1.35});return;}
    if(scout.swing>=0){
      timedPoses(x,y,136,[[0,art,0,d],[.22,art,2,d],[hexStrike.contact,art,3,d],[1.25,art,0,d]],scout.swing);
      if(scout.swing>.32&&scout.swing<hexStrike.contact)paintEffect('marker',x,y-110,36,0,.8);
    }else if(scout.hurt>0)actorFrame(art,0,d,x,y,136,{twist:-.16});
    else if(Math.hypot(scout.vx,scout.vy)>15)cycle(art,[[0,d],[1,d]],scout.walk*3,x,y,136);
    else actorFrame(art,0,d,x,y,136);
    return;
  }
  const [scoutAtlas,scoutVertical]=enemyArt[scout.type];
  const remote=isGuest();
  const x=remote?scout.viewX:scout.x,y=remote?scout.viewY:scout.y;
  const opts={flip:scout.dx>0};
  const heading=direction(scout);
  const vertical=heading===0||heading===2;
  const walkRows=heading===0?0:1;
  const swingRows=heading===0?2:3;
  if(!scout.hp) {
    const fallen={...opts,alpha:scout.drop?1:.67};
    if(scout.dead>0)timedPoses(x,y,136,[[0,scoutAtlas,2,1],[.10,scoutAtlas,2,2],[.23,scoutAtlas,2,3]],.31-scout.dead,fallen);
    else actorFrame(scoutAtlas,2,3,x,y,136,fallen);
    return;
  }
  if(scout.hurt>0){
    timedPoses(x,y,136,[[0,scoutAtlas,2,1],[.12,scoutAtlas,2,2],[.26,scoutAtlas,2,3]],.36-scout.hurt,opts);
  }else if(scout.swing>=0){
    if(vertical)timedPoses(x,y,136,[
      [0,scoutVertical,walkRows,0],[.20,scoutVertical,swingRows,0],[scoutStrike.contact-.02,scoutVertical,swingRows,1],
      [scoutStrike.follow-.04,scoutVertical,swingRows,2],[.87,scoutVertical,swingRows,3]
    ],scout.swing,{});
    else timedPoses(x,y,136,[
      [0,scoutAtlas,2,0],[.20,scoutAtlas,1,0],[scoutStrike.contact-.02,scoutAtlas,1,1],
      [scoutStrike.follow-.04,scoutAtlas,1,2],[.87,scoutAtlas,1,3]
    ],scout.swing,opts);
  }else if(Math.hypot(scout.vx,scout.vy)>18){
    const row=vertical?walkRows:scout.alert?3:0;
    cycle(vertical?scoutVertical:scoutAtlas,[[row,0],[row,1],[row,2],[row,3]],scout.walk*4,x,y,136,vertical?{}:opts);
  }else{
    if(vertical)actorFrame(scoutVertical,walkRows,0,x,y,136);
    else actorFrame(scoutAtlas,2,0,x,y,136,opts);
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
const effectFrames={sword:0,heavy:1,staff:0,dirk:0,shadow:2,ward:3,orb:4,impact:5,absorb:6,marker:7};
function paintEffect(kind,x,y,size,angle,alpha){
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
function arbalistShotOffset(shot){
  if(!arbalistShotOffsets.has(shot)){
    let source=shot.owner===player.id?player:null;
    if(!source)for(const {hero} of party.values())if(hero?.heroId===shot.owner||hero?.id===shot.owner){source=hero;break;}
    let offset=null;
    if(defaultArbalist(source)){
      const dx=Math.cos(shot.angle),dy=Math.sin(shot.angle);
      const heading=direction({dx,dy});
      if(shot.kind==='bolt'){
        const [mx,my]=arbalistModule.releaseOffset(arbalistRig,heading);
        offset=[mx-6*dx,my-6*dy];
      }else{
        const [mx,my]=arbalistModule.castReleaseOffset(arbalistRig,heading);
        offset=[mx-32*dx,my-32*dy];
      }
    }
    arbalistShotOffsets.set(shot,offset);
  }
  return arbalistShotOffsets.get(shot);
}
function boltBehindHero(shot){
  return arbalistRig&&shot.kind==='bolt'&&shot.left>kit.crossbow.reach-72&&Math.sin(shot.angle)<-.7&&arbalistShotOffset(shot);
}
function paintShot(shot){
  const offset=arbalistRig&&shot.kind!=='hex'?arbalistShotOffset(shot):null;
  const launch=offset?(shot.kind==='lance'?clamp((shot.left-lanceReach+108)/108,0,1):1):0;
  const x=shot.x+(offset?.[0]??0)*launch,y=shot.y-42+((offset?.[1]??-42)+42)*launch;
  if(!onCamera(x,y,56,56,56,56))return;
  ctx.save();ctx.translate(x,y);ctx.rotate(shot.angle);
  if(shot.kind==='bolt')ctx.drawImage(boltArt,-26,-4,52,8);
  else if(shot.kind==='hex')ctx.drawImage(hexArt,-28,-13,56,26);
  else ctx.drawImage(lanceArt,-51,-16,102,32);
  ctx.restore();
}
function vfx(){
  for(const fx of effects){
    if(fx.life<=0) continue;
    const phase=1-fx.life/fx.max;
    const strike=fx.kind==='sword'||fx.kind==='heavy';
    const base=fx.kind==='heavy'?192:strike?146:fx.kind==='impact'?83:162;
    const envelope=Math.min(1,(1-phase)*2.8);
    const size=base*(.58+phase*.7),margin=size*.72;
    if(onCamera(fx.x,fx.y,margin,margin,margin,margin))paintEffect(fx.kind,fx.x,fx.y,size,fx.angle,envelope);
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
  camera.zoom=Math.max(width/1150,height/650,.58);
  if(cinematic)camera.zoom=Math.min(camera.zoom*(state==='waking'?openingZoom:1.64),height/320);
  camera.w=width/camera.zoom;
  camera.h=height/camera.zoom;
  camera.x=clamp(player.x-camera.w*(cinematic?.5:.46),0,Math.max(0,world.width-camera.w));
  camera.y=clamp(player.y-camera.h*(cinematic?.53:.50),0,Math.max(0,world.height-camera.h));
  const zoom=camera.zoom*scale;
  ctx.setTransform(zoom,0,0,zoom,-camera.x*zoom,-camera.y*zoom);
  drawTerrain(ctx,camera,settings.quality==='low');
  if(zone.hazard&&onCamera(zone.hazard.x,zone.hazard.y,155,155,155,155)){
    paintEffect('shadow',zone.hazard.x,zone.hazard.y,zone.hazard.radius*2,now*.14,.54);
  }
  if(arbalistRig)for(const shot of shots.values())if(boltBehindHero(shot))paintShot(shot);
  actorLayers.length=0;
  actorLayers.push(player);
  const remote=isGuest();
  if(!cinematic){
    for(const scout of encounters.values()){
      const x=remote?scout.viewX:scout.x,y=remote?scout.viewY:scout.y;
      if(presentEnemy(scout)&&onCamera(x,y,105,105,32,160))actorLayers.push(scout);
    }
    for(const {hero:member} of party.values()){
      if(member?.alive&&onCamera(member.viewX,member.viewY,105,105,32,160))actorLayers.push(member);
    }
  }
  actorLayers.sort(compareActorDepth);
  for(const actor of actorLayers){
    if(actor.type)enemy(actor);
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
      if(player.fire&&onCamera(fire.x,fire.y,65,65,30,70))drawGlint(fire.x-26,fire.y-32,2.1);
    }
    if(onCamera(fire.x,fire.y,50,50,30,70))drawGlint(fire.x,fire.y-30,1.4);
    if(onCamera(zone.gate.x,zone.gate.y,50,50,30,70))drawGlint(zone.gate.x,zone.gate.y-22,1);
    for(const cache of zone.caches){
      if(!player.cacheClaims.includes(cache.id)&&onCamera(cache.x,cache.y,50,50,30,70))drawGlint(cache.x,cache.y-22,2);
    }
    for(const scout of encounters.values()){
      const x=remote?scout.viewX:scout.x,y=remote?scout.viewY:scout.y;
      if(scout.drop&&onCamera(x,y,80,80,30,110))drawLoot(scout);
      if(player.reveal>0&&liveEnemy(scout)){
        const x=clamp(scout.x,camera.x+42,camera.x+camera.w-42);
        const y=clamp(scout.y-138,camera.y+94,camera.y+camera.h-100);
        paintEffect('marker',x,y,38,0,.85);
      }
    }
    if(coopStarted){
      drawChatBubble(isGuest()?guestId:'host',player.x,player.y-(arbalistRig&&defaultArbalist(player)?25:0));
      for(const {hero} of party.values()){
        if(hero&&onCamera(hero.viewX,hero.viewY,105,105,32,160))drawChatBubble(hero.id,hero.viewX,hero.viewY-(arbalistRig&&defaultArbalist(hero)?25:0));
      }
    }
  }
}
function resize(){
  const width=canvas.clientWidth,height=canvas.clientHeight;
  if(!width||!height) return;
  const max=settings.quality==='low'?.82:1.35;
  const scale=Math.min(devicePixelRatio||1,max,1920/width,1080/height);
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
        if(scout.swing>=0)scout.swing+=dt;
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
  if(state==='dispatch'){display('play');return;}
  line++;
  if(line>=story.length){wake=0;display('reveal');return;}
  showLine('',story[line],line===story.length-1?'Draw back the blanket':'Continue');
});
$('weapon').addEventListener('change',event=>{player.weapon=event.target.value;restLabels();});
$('spell').addEventListener('change',event=>{player.spell=event.target.value;player.powerTier=0;restLabels();updateHud();});
$('power-upgrade').addEventListener('click',()=>{
  if(!$('rest').open||watchfireOccupied()||!player.inventory.powers.includes(player.spell))return;
  const tier=player.powerRanks[player.spell]??0,cost=powerTierCost(tier);
  if(player.renown<cost)return;
  player.renown-=cost;player.powerRanks[player.spell]=tier+1;
  restLabels();updateHud();restSave();sound.play('save');
  notify(grades[tier+1]+' · '+powerNames[player.spell]+' unlocked');
});
$('status-badge').addEventListener('click',openSheet);
$('next-power').addEventListener('click',()=>{if(canAct())changePower(1);});
$('gear').addEventListener('change',event=>{
  const fraction=player.hp/maxHealth();
  player.gear=event.target.value;player.field=fieldValues(player.stats,player.gear);
  player.hp=maxHealth()*fraction;
  updateAppearance();restLabels();updateHud();
});
function restAtWatchfire(){
  player.checkpoint=player.zone;
  player.fire=true;player.hp=maxHealth();player.stamina=player.field.stamina;player.focus=player.field.focus;player.action=null;player.veil=0;player.reveal=0;player.rally=0;player.venom=0;player.venomTick=0;
  if(!isGuest())resetEncounters();
  player.charges=player.relic?relicCharges:0;
  player.relicHits=0;player.focusHits=0;
  restSave();
  restLabels();
  updateHud();
  sound.play('save');
  notify(storageOk?'Rested · Progress saved':'Rested · This browser could not save');
}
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
function openChart(){
  const image=$('chart-image');
  if(!image.hasAttribute('src')) image.src=new URL('./assets/crossing-chart.webp',import.meta.url);
  const [left,top]=zone.marker;
  $('chart-marker').style.left=left+'%';$('chart-marker').style.top=top+'%';
  $('chart-marker').dataset.zone=player.zone;
  $('chart-marker').textContent='◆ '+zone.name+' · You are here';
  $('chart').showModal();
}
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
  return player.hp>0&&!watchfireOccupied()&&inRestArea(player.x,player.y)&&members.every(hero=>inRestArea(hero.x,hero.y));
}
function playerSnapshot(){
  const data=Object.fromEntries(['x','y','dx','dy','name','armor','crouch','moving','guard','sprint','hurt','block','weapon','rank','stats'].map(key=>[key,player[key]]));
  data.hidden=player.veil>0&&player.veilKind==='shadow';
  for(const key of ['veil','veilKind','reveal','venom','rally'])data[key]=player[key];
  data.charging=player.action?.holding===true;data.charged=player.action?.charged===true;
  data.alive=player.hp>0;
  data.heroId=player.id;
  if(trial){data.portrait=player.portrait;data.face=player.face;}
  data.gear=player.gear;data.spell=player.spell;
  data.action=player.action?.kind;data.heading=player.action?.heading;data.time=player.action?.t;
  return data;
}
function setPartyHero(id,data){
  if(!data||![data.x,data.y,data.dx,data.dy].every(Number.isFinite)) return null;
  const member=party.get(id)??{};
  const prior=member.hero;
  const gear=Object.hasOwn(protection,data.gear)?data.gear:'scoutLeather';
  const armor=readArmor(data.armor),look=Object.values(armor).join('/')+'/'+gear;
  const art=prior?.look===look?prior.art:costume(armor,gear);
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
    walk:prior?.walk??0,field:fieldValues(readStats(data.stats),gear),
    weapon:Object.hasOwn(kit,data.weapon)?data.weapon:'sword',spell:Object.hasOwn(powerNames,data.spell)?data.spell:'',
    action:['attack','dodge','cast','bash'].includes(data.action)?{kind:data.action,heading:[0,1,2,3].includes(data.heading)?data.heading:0,t:Number.isFinite(data.time)?clamp(data.time,0,1):0,holding:data.charging===true,charged:data.charged===true}:null
  };
  if(prior&&arbalistVisuals.has(prior))arbalistVisuals.set(member.hero,arbalistVisuals.get(prior));
  party.set(id,member);
  if(!prior&&!isGuest())scaleEncounters();
  return member;
}
function worldFlags(){
  return {fire:player.fire,scavenged:player.scavenged,zone:player.zone,cacheClaims:player.cacheClaims,checkpoint:player.checkpoint};
}
function sendWorld(peer){
  const rows=encodeEnemies(encounters);
  const total=Math.max(1,Math.ceil(rows.length/20)),frame=++frameNumber;
  for(let part=0;part<total;part++){
    coop.send({kind:'world',frame,part,total,flags:worldFlags(),rows:rows.slice(part*20,part*20+20)},peer);
  }
}
function receiveWorld(packet){
  if(!Array.isArray(packet.rows)||packet.rows.length>20||!Number.isInteger(packet.frame)
    ||!Number.isInteger(packet.part)||!Number.isInteger(packet.total)||packet.total<1
    ||packet.total>20||packet.part<0||packet.part>=packet.total)return;
  if(packet.part===0&&packet.flags?.zone&&packet.flags.zone!==player.zone&&Object.hasOwn(zones,packet.flags.zone))travelTo(packet.flags.zone);
  if(packet.part===0)worldFrame={frame:packet.frame,seen:new Set(),next:0};
  if(worldFrame?.frame!==packet.frame||worldFrame.next!==packet.part)return;
  worldFrame.next++;
  for(const row of packet.rows){
    readEnemy(encounters,row);
    if(Array.isArray(row))worldFrame.seen.add(row[0]);
  }
  if(packet.part===packet.total-1){
    for(const id of encounters.keys())if(!worldFrame.seen.has(id))encounters.delete(id);
    applyWorldFlags(packet.flags);
    worldFrame=null;
  }
}
function applyWorldFlags(flags){
  if(!flags)return;
  player.checkpoint=readCheckpoint(flags);
  if(Array.isArray(flags.cacheClaims))player.cacheClaims=flags.cacheClaims.filter(id=>['beacon-tent','beacon-tail'].includes(id));
  player.fire=flags.fire===true;
  player.scavenged=flags.scavenged===true;
}
function hostSpawn(){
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
  guestSolo={fire:saved?.fire===true,scavenged:saved?.scavenged===true,zone:saved?.zone??'watchfire',cacheClaims:saved?.cacheClaims??[],checkpoint:readCheckpoint(saved)};
  restore(saved);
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
  if(isGuest()&&packet.kind==='travel'&&Object.hasOwn(zones,packet.zone)&&packet.zone!==player.zone){travelTo(packet.zone);return;}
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
    burst(packet.effect,source.x+(strike?Math.cos(angle)*51:0),source.y-39+(strike?Math.sin(angle)*51:0),strike?.25:.6,angle);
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
    if(packet.kind==='strike'&&now>=(member.nextStrike??0)){
      const bash=packet.bash===true;
      const blade=bash?(hero.weapon==='crossbow'?crossbowBash:null):(!kit[hero.weapon].ranged?kit[hero.weapon]:null);
      if(blade){
        member.nextStrike=now+blade.end*.85;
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
    if(packet.kind==='cache')claimCache(nearbyCache(hero),peerId);
    if(packet.kind==='dispatch-request'&&player.zone==='watchfire'&&distance(hero,startPoint)<75)recoverDispatch(false,peerId);
    if(packet.kind==='bolt'&&hero.weapon==='crossbow'&&now>=(member.nextStrike??0)){
      member.nextStrike=now+.62;fireShot(hero,'bolt');
    }
    if(packet.kind==='cast-lance'&&hero.spell==='lance'&&now>=(member.nextMagic??0)){
      member.nextMagic=now+.47;fireShot(hero,'lance',Number.isInteger(packet.tier)?clamp(packet.tier,0,4):0);
    }
    if(packet.kind==='rest-request'&&inRestArea(hero.x,hero.y)&&canRestTogether()){
      restAtWatchfire();coop.send({kind:'rest'});sendWorld();
    }
  }else{
    if(packet.kind==='bash-impact'){
      const enemy=encounters.get(packet.id);
      if(enemy){burst('impact',enemy.viewX,enemy.viewY-50,.25);sound.play('hit');}
    }
    if(packet.kind==='enemy-swing'&&Number.isFinite(packet.angle)){
      const enemy=encounters.get(packet.id);
      if(enemy){
        const x=enemy.viewX+Math.cos(packet.angle)*45,y=enemy.viewY-38+Math.sin(packet.angle)*45;
        burst('heavy',x,y,.24,packet.angle);
        if(distance(player,enemy)<290)sound.play('strike');
      }
    }
    if(packet.kind==='hex-hit'&&state==='play'&&[packet.x,packet.y].every(Number.isFinite))hexHit(packet);
    if(packet.kind==='hit'&&state==='play'&&[packet.x,packet.y].every(Number.isFinite))hurtPlayer(23,packet);
    if(packet.kind==='rest'&&state!=='death'&&inRestArea(player.x,player.y))restAtWatchfire();
    if(packet.kind==='dispatch'&&!player.scavenged){
      player.scavenged=true;notify('Company dispatch recovered');updateHud();
    }
    if(packet.kind==='loot-granted')giveLoot(packet.loot);
    if(packet.kind==='basic-landed')recoverOnStrike();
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
      for(const entry of book.all())options.add(new Option(entry.name+' · '+(entry.fire?'Last Watchfire':'Fallen company'),entry.id));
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
for(const id of ['quality','music','sound']){
  const input=$(id);
  input.value=settings[id];
  input.addEventListener('input',()=>{
    settings[id]=id==='quality'?input.value:Number(input.value);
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
const loadNames=['beacon-overview','terrain-overview','actors','motion','wake-sequence','effects','hero-stride','hero-guard','hero-recoil','hero-guard-walk','hero-sprint','horde-stalker','horde-stalker-vertical','winter-bandit','winter-bandit-vertical','interaction-glint','valcori-staff','radiant-lance','sylithia-reliquary','valcori-sneak','valcori-run','valcori-reaction','draegath-motion','draegath-sword','draegath-action','hag-caster','crossbow-bolt','hag-hex'];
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
  const results=await Promise.allSettled(loadNames.filter(name=>!loadedArt.has(name)).map(async name=>{
    loadedArt.set(name,await loadImage('./assets/'+name+'.webp'));
    progress.value=loadedArt.size;status();
  }));
  if(trial){
    try{
      $('loading').textContent='Fitting armor…';
      wardrobe=await import('./wardrobe.mjs?v=2');
      await wardrobe.load();
    }catch(error){console.error(error);results.push({status:'rejected'});}
  }
  if(results.some(result=>result.status==='rejected')){
    $('loading').textContent='Some field art could not load.';
    $('retry-load').hidden=false;
    return;
  }
  const [beaconOverview,overview,sprites,motion,intro,visualEffects,stride,guard,recoil,guardWalk,sprintArt,horde,hordeVertical,bandit,banditVertical,glint,staff,lance,reliquary,sneakArt,runArt,reactionArt,bowSheet,bladeSheet,actionSheet,caster,bolt,hex]=loadNames.map(name=>loadedArt.get(name));
  atlas=sprites;motionAtlas=motion;introAtlas=intro;effectAtlas=visualEffects;
  strideAtlas=stride;guardAtlas=guard;recoilAtlas=recoil;guardWalkAtlas=guardWalk;sprintAtlas=sprintArt;
  enemyArt.horde=[horde,hordeVertical];enemyArt.bandit=[bandit,banditVertical];
  glintArt=glint;staffAtlas=staff;lanceArt=lance;relicArt=reliquary;
  staffSneak=sneakArt;staffRun=runArt;staffReaction=reactionArt;
  lightBow=bowSheet;lightBlade=bladeSheet;lightAction=actionSheet;enemyArt.hexer=caster;boltArt=bolt;hexArt=hex;
  zoneTerrain.set('watchfire',terrainRenderer(overview,zones.watchfire));
  zoneTerrain.set('beacon',terrainRenderer(beaconOverview,zones.beacon));
  setZone('watchfire');
  updateAppearance();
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
