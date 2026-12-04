import {createSoundscape} from './audio.mjs?v=4';
import {clamp,loadImage,terrainRenderer,world} from './terrain.mjs';
import {armorChoices,cleanName,createSaveBook,portraits,readArmor} from './saves.mjs?v=3';
import {recolor} from './appearance.mjs?v=3';
import {createInvite,createLinkedCoop,roomFromLink} from './invites.mjs?v=4';
import {crossesContact,inArc,resolveGuard} from './combat.mjs';
import {characterGrade,fieldValues,gradeCost,grades,powerNames,readStats,startingKits,statDescriptions,statNames,weaponNames} from './progression.mjs';

const $ = id => document.getElementById(id);
const sound = createSoundscape();
const canvas = $('world'), ctx = canvas.getContext('2d',{alpha:false});
const poseLayer=document.createElement('canvas');
poseLayer.width=poseLayer.height=256;
const poseCtx=poseLayer.getContext('2d');
const settingsKey = 'ih-winter-crossing.settings.v1';
const book = createSaveBook(getStorage());
const startPoint = {x:448,y:378}, fire = {x:1266,y:368};
const kit = {sword:{damage:25,reach:92,cost:22,windup:.27,end:.66},heavy:{damage:41,reach:109,cost:34,windup:.43,end:.92}};
const scoutStrike = {prepare:.40,contact:.53,follow:.70,end:1.10,reach:88};
const headings=[[0,1],[1,0],[0,-1],[-1,0]];
const walls = [[144,184,210,135],[957,216,139,100],[1098,126,322,179],[1402,240,95,133],[22,772,211,237],[1340,724,185,285]];
const camera = {x:0,y:0,w:0,h:0,zoom:1};
const keys = new Set(), stick = {id:null,x:0,y:0};
const player = {x:startPoint.x,y:startPoint.y,hp:100,stamina:100,focus:3,id:'',name:'',armor:readArmor(),portrait:'neutral',rank:1,renown:0,weapon:'sword',spell:'shadow',scavenged:false,fire:false,dx:1,dy:0,crouch:false,guard:false,moving:false,action:null,step:0,walk:0,vx:0,vy:0,hurt:0,block:0,recoilX:0,recoilY:0,veil:0,reveal:0};
const scout = {x:822,y:414,dx:-1,dy:0,hp:71,alert:false,swing:-1,recover:0,hurt:0,dead:0,patrol:0,drop:false,vx:0,vy:0,walk:0,recoilX:0,recoilY:0};
const route = [[822,414],[954,533],[743,572],[680,439]];
const story = [
  'The snow had nearly covered them all.',
  'Draegath ordered the company to hold until Hornbach’s Fullers arrived. Their horns never came.',
  'One watchfire still burns. Recover the company dispatch. Rotia needs to know where the line broke.'
];
const effects = [];
let state = 'start', wake = 0, line = 0, last = performance.now(), now = 0, nextHud = 0;
let noticeUntil=0,drawTerrain,atlas,motionAtlas,introAtlas,effectAtlas,strideAtlas,guardAtlas,recoilAtlas,scoutAtlas,scoutVertical,viewport;
let playerArt,partnerArt;
let assetsReady=false, storageOk=true, runCheckpoint=null, characterOrigin='new', appearanceDraft, portraitRevision=0;
let coop=null, coopConnected=false, coopStarted=false, remoteReady=false, partner=null, nextPacket=0;
let partnerLook='', remoteStrike=0;
let frameTime=0,frameCount=0,guardPointer=null,sprintPointer=null,hitPause=0;
let guardWalkAtlas,sprintAtlas;
const portraitImages = new Map();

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
function restSave() {
  runCheckpoint = Object.fromEntries(['id','name','armor','portrait','fire','rank','renown','weapon','spell','scavenged','kit','stats','points'].map(k=>[k,player[k]]));
  storageOk=book.save(runCheckpoint);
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
    const where=entry.fire?'Last Watchfire':'Fallen company';
    progress.textContent='Rank '+entry.rank+' · '+where+(entry.updatedAt?' · '+new Date(entry.updatedAt).toLocaleDateString():'');
    button.append(name,progress);
    button.onclick=()=>{$('saves').close();begin(entry);};
    list.append(button);
  }
  $('saves').showModal();
}
function restore(saved) {
  Object.assign(player,{
    x:saved?.fire ? fire.x : startPoint.x, y:saved?.fire ? fire.y+57 : startPoint.y,
    id:saved?.id??crypto.randomUUID(),name:'',armor:readArmor(),portrait:'neutral',rank:1,renown:0,weapon:'sword',spell:'shadow',
    kit:'scout',stats:readStats(startingKits.scout.stats),points:0,
    scavenged:false,fire:false,dx:1,dy:0,crouch:false,guard:false,sprint:false,exhausted:false,staminaDelay:0,moving:false,action:null,step:0,walk:0,vx:0,vy:0,hurt:0,block:0,recoilX:0,recoilY:0,veil:0,reveal:0
  },saved ?? {});
  player.field=fieldValues(player.stats);
  player.hp=maxHealth();player.stamina=player.field.stamina;player.focus=player.field.focus;
  resetScout();
  effects.length = 0;hitPause=0;
  updateAppearance();
  updateHud();
}
function resetScout() {
  Object.assign(scout,{x:822,y:414,viewX:822,viewY:414,dx:-1,dy:0,hp:71,alert:false,swing:-1,recover:0,hurt:0,dead:0,patrol:0,drop:false,vx:0,vy:0,walk:0,recoilX:0,recoilY:0});
}
function maxHealth() { return player.field.health; }
function distance(a,b) { return Math.hypot(a.x-b.x,a.y-b.y); }
function insideWall(x,y) {
  return walls.some(([left,top,w,h])=>x>=left-10&&x<=left+w+10&&y>=top-7&&y<=top+h+7);
}
function move(who,dx,dy) {
  const x = clamp(who.x+dx,49,world.width-49);
  const y = clamp(who.y+dy,70,world.height-62);
  if(!insideWall(x,who.y)) who.x=x;
  if(!insideWall(who.x,y)) who.y=y;
}
function clearInputs() {
  keys.clear();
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
  $('dialogue').hidden = !['intro','death','dispatch'].includes(next);
  $('chapter').hidden = !['waking','intro','reveal'].includes(next);
  if (next !== 'play') clearInputs();
  else canvas.focus({preventScroll:true});
}
function begin(saved) {
  if (!assetsReady) return;
  sound.start();
  runCheckpoint = saved;
  restore(saved);
  if(!saved&&coopStarted&&coop.role==='guest')player.x+=43;
  line = wake = 0;
  sound.state('crossing');
  display(saved ? 'play' : 'waking');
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
  $('objective').textContent = player.fire ? 'Last Watchfire secured' : player.scavenged ? 'Reach the watchfire' : 'Recover the company dispatch';
  $('hero-name').textContent=player.name;
  $('resources').textContent = 'Rank ' + player.rank + ' · ' + player.focus + ' focus · ' + player.renown + ' renown';
  document.querySelector('[data-action=crouch]').setAttribute('aria-pressed',String(player.crouch));
  document.querySelector('[data-action=guard]').setAttribute('aria-pressed',String(player.guard));
  document.querySelector('[data-action=sprint]').setAttribute('aria-pressed',String(player.sprint));
}
function costume(armor){
  return {
    idle:recolor(atlas,armor,{heroRows:true}),motion:recolor(motionAtlas,armor),stride:recolor(strideAtlas,armor),
    guard:recolor(guardAtlas,armor),recoil:recolor(recoilAtlas,armor),
    guardWalk:recolor(guardWalkAtlas,armor),sprint:recolor(sprintAtlas,armor)
  };
}
function updateAppearance(){
  if(strideAtlas)playerArt=costume(player.armor);
}
function makeArmorOptions(){
  for(const [part,options] of Object.entries(armorChoices)){
    const group=document.createElement('fieldset');
    const legend=document.createElement('legend');
    legend.textContent={cloak:'Cloak',plate:'Armor plates',trim:'Metal trim'}[part];
    group.append(legend);
    for(const option of options){
      const label=document.createElement('label');
      const input=document.createElement('input');
      const swatch=document.createElement('i');
      swatch.style.setProperty('--swatch',option.color);
      input.type='radio';input.name=part;input.value=option.id;
      label.append(input,swatch,document.createTextNode(option.label));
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
async function drawPortrait(){
  const revision=++portraitRevision;
  const portrait=$('portrait'), confirm=$('confirm-character');
  const id=appearanceDraft.portrait;
  const armor={...appearanceDraft.armor};
  confirm.disabled=true;
  try{
    const image=await portraitSource(id);
    if(revision!==portraitRevision||!$('character').open) return;
    const output=portrait.getContext('2d');
    output.clearRect(0,0,portrait.width,portrait.height);
    const scale=Math.min(portrait.width/image.width,portrait.height/image.height);
    const final=recolor(image,armor);
    output.drawImage(final,(portrait.width-image.width*scale)/2,portrait.height-image.height*scale,image.width*scale,image.height*scale);
    portrait.setAttribute('aria-label',id+' close-up of your hero in Rotian armor');
    confirm.disabled=false;
  }catch(error){
    if(revision===portraitRevision){
      $('character-title').textContent='Portrait could not load';
      console.error(error);
    }
  }
}
function openCharacter(origin){
  characterOrigin=origin;
  appearanceDraft={portrait:player.portrait,armor:readArmor(player.armor)};
  $('character-title').textContent=origin==='new'?'The Survivor':'Refit armor';
  $('confirm-character').textContent=origin==='new'?'Begin crossing':'Wear this armor';
  $('character-name').value=player.name;
  $('starting-kit').hidden=origin!=='new';
  const form=$('character-form');
  form.elements.namedItem('portrait').value=appearanceDraft.portrait;
  for(const [part,value] of Object.entries(appearanceDraft.armor)) form.elements.namedItem(part).value=value;
  if(origin==='new'){
    $('kit-select').value='scout';
    $('training-select').value='Vitality';
    updateKitSummary();
  }
  $('character').showModal();
  void drawPortrait();
}
makeArmorOptions();
for(const [id,entry] of Object.entries(startingKits)) $('kit-select').add(new Option(entry.name,id));
for(const name of statNames)$('training-select').add(new Option(name+' +1 grade',name));
function updateKitSummary(){
  const selected=startingKits[$('kit-select').value];
  const attributes=Object.keys(selected.stats).map(name=>name+' E').join(' · ');
  $('kit-summary').textContent=weaponNames[selected.weapon]+' · '+powerNames[selected.spell]+' · '+attributes;
  $('training-summary').textContent=statDescriptions[$('training-select').value];
}
$('kit-select').addEventListener('change',updateKitSummary);
$('training-select').addEventListener('change',updateKitSummary);
$('character-form').addEventListener('change',event=>{
  const {name,value}=event.target;
  if(name==='portrait'&&portraits.includes(value)) appearanceDraft.portrait=value;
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
  player.portrait=appearanceDraft.portrait;
  updateAppearance();
  $('character').close();
  if(characterOrigin==='new'){
    player.kit=$('kit-select').value;
    const chosen=startingKits[player.kit];
    player.weapon=chosen.weapon;player.spell=chosen.spell;
    player.stats=readStats(chosen.stats);
    player.stats[$('training-select').value]++;
    player.field=fieldValues(player.stats);
    player.hp=player.field.health;player.stamina=player.field.stamina;player.focus=player.field.focus;
    restSave();
    display('play');
    if(coopStarted) coop.send({kind:'ready'});
  }
  updateHud();
});
$('character-name').addEventListener('input',event=>event.target.setCustomValidity(''));
function restLabels(){
  $('weapon').value=player.weapon;
  $('weapon').options[1].disabled=!player.scavenged&&player.kit!=='watch';
  $('spell').value=player.spell;
  $('weapon-art').dataset.icon=player.weapon;
  $('spell-art').dataset.icon=player.spell;
  $('weapon-note').textContent=player.weapon==='sword'?'Quick strikes and recovery.':'A shield house’s heavy blade. Longer reach and windup.';
  $('spell-note').textContent={
    shadow:'Break the scout’s pursuit and hide briefly.',
    ward:'Invoke the Protector to absorb most of the next hit.',
    orb:'Locate the Horde scout, even outside your view.'
  }[player.spell];
  const cost = player.rank * 2;
  $('level').disabled=player.renown<cost || player.rank===12;
  $('rest-info').textContent='Rank '+player.rank+' · '+player.renown+' renown · '+player.points+' unspent points'+(player.rank===12 ? ' · Highest rank' : ' · Next rank costs '+cost+' renown');
}
function sheetDefinition(id,entries){
  const root=$(id);root.replaceChildren();
  for(const [title,description] of entries){
    const dt=document.createElement('dt'),dd=document.createElement('dd');
    dt.textContent=title;dd.textContent=description;root.append(dt,dd);
  }
}
function drawSheet(){
  const values=player.field;
  $('sheet-name').textContent=player.name;
  $('sheet-rank').textContent='Rank '+player.rank+' · Character grade '+characterGrade(player.stats)+' · '+player.renown+' renown · '+startingKits[player.kit].name;
  $('sheet-points').textContent=player.points+' unspent points · '+gradeCost+' points per grade';
  const numbers={
    Strength:(kit[player.weapon].damage+values.melee)+' melee damage',
    Precision:Math.round(183*values.sight)+' standing / '+Math.round(94*values.sight)+' crouched detection range',
    Intelligence:values.focus+' max focus · '+Math.round(values.duration*100)+'% power duration',
    Vitality:values.health+' max health · '+values.stamina+' max stamina',
    Speed:Math.round(values.pace*100)+'% movement and dash speed'
  };
  const list=$('sheet-stats');list.replaceChildren();
  for(const name of statNames){
    const rank=player.stats[name],row=document.createElement('div');
    const title=document.createElement('strong'),desc=document.createElement('small'),button=document.createElement('button');
    row.className='stat-row';
    title.textContent=name+' · '+grades[rank];desc.textContent=numbers[name]+'. '+statDescriptions[name];
    button.textContent=rank===5?'Grade A':grades[rank]+' to '+grades[rank+1];
    button.setAttribute('aria-label','Raise '+name+' to grade '+(grades[rank+1]??'A')+' for '+gradeCost+' points');
    button.disabled=rank===5||player.points<gradeCost||!$('rest').open;
    button.addEventListener('click',()=>{
      if(player.points<gradeCost||player.stats[name]>=5||!$('rest').open)return;
      const before=player.field;
      player.stats[name]++;player.points-=gradeCost;player.field=fieldValues(player.stats);
      player.hp+=player.field.health-before.health;
      player.stamina+=player.field.stamina-before.stamina;
      player.focus+=player.field.focus-before.focus;
      restLabels();updateHud();drawSheet();sound.play('save');
    });
    row.append(title,desc,button);list.append(row);
  }
  const outfit=Object.entries(armorChoices).map(([part,choices])=>choices.find(item=>item.id===player.armor[part]).label).join(' · ');
  const spellBase={shadow:4.5,ward:8,orb:11};
  const powerDesc={shadow:'Break pursuit and hide from the scout.',ward:'Absorb most of the next blow.',orb:'Reveal the scout beyond your view.'};
  sheetDefinition('sheet-loadout',[
    [weaponNames[player.weapon],numbers.Strength+' · '+kit[player.weapon].cost+' stamina per strike'],
    ['Rotian infantry armor',outfit],
    [powerNames[player.spell],powerDesc[player.spell]+' '+(spellBase[player.spell]*values.duration).toFixed(1)+' s · 1 focus per cast']
  ]);
  sheetDefinition('sheet-skills',[
    ['Swordplay · '+grades[player.stats.Strength],'Time the windup and face your target.'],
    ['Guard · '+grades[player.stats.Vitality],'Hold Q or the on-screen guard button. A normal scout strike costs 29 stamina to block.'],
    ['Quiet Step · '+grades[player.stats.Precision],'Crouch to reduce detection.'],
    ['Sprint · '+grades[player.stats.Speed],'Hold Shift or the on-screen Sprint button while moving. Costs 25 stamina per second.'],
    ['Dodge · '+grades[player.stats.Speed],'Dodge in your current facing direction. Costs 25 stamina.']
  ]);
  $('sheet-context').textContent=$('rest').open?'Spend your points here. Rest and save to keep these changes.':'Spend advancement points at the Last Watchfire.';
}
function openSheet(){
  if(state!=='play'||$('hero-sheet').open||$('options').open||$('character').open)return;
  clearInputs();drawSheet();$('hero-sheet').showModal();
}
$('hero-sheet-button').addEventListener('click',openSheet);
$('rest-sheet').addEventListener('click',openSheet);
$('close-sheet').addEventListener('click',()=>$('hero-sheet').close());
$('hero-sheet').addEventListener('close',()=>{if(!$('rest').open)canvas.focus({preventScroll:true});});
function interaction() {
  if(distance(player,fire)<90 && !scout.alert) return 'watchfire';
  if(!player.scavenged && distance(player,startPoint)<68) return 'dispatch';
  if(scout.drop && distance(player,scout)<65) return 'drop';
  return null;
}
function interact() {
  if (state!=='play'||$('rest').open||$('options').open) return;
  const kind=interaction();
  if(kind==='watchfire'){
    clearInputs();
    restLabels();
    $('rest').showModal();
    sound.state('rest');
  }
  if(kind==='dispatch'){
    player.scavenged=true;
    player.renown+=2;
    display('dispatch');
    showLine('Dispatch to Hornbach','The Horde breached the western watch line. Relight the relay so the Queen’s Fullers can find safe ice. A Steibach watch blade lies beside the sealed orders.');
  }
  if(kind==='drop'){
    if(coopStarted&&coop.role==='guest'){coop.send({kind:'loot'});return;}
    scout.drop=false;
    player.renown+=2;
    sound.play('panel');
    notify('Recovered 2 renown');
  }
}
function action(kind) {
  if(state!=='play'||$('rest').open||$('options').open||$('character').open||$('hero-sheet').open) return;
  if(kind==='crouch' && !player.action) { player.crouch=!player.crouch;updateHud();return; }
  if(player.action || player.hurt>.11 || player.block>0 || (player.guard&&kind!=='dodge')) return;
  const blade=kit[player.weapon];
  if(kind==='attack' && player.stamina>=blade.cost){
    player.stamina-=blade.cost;
    const heading=direction(player);
    const [dx,dy]=headings[heading];
    player.dx=dx;player.dy=dy;
    player.action={kind,t:0,heading};
  }
  if(kind==='dodge'&&player.stamina>=25){
    player.stamina-=25;
    player.crouch=false;
    const heading=direction(player);
    const [x,y]=headings[heading];
    player.guard=false;
    player.action={kind,t:0,heading,x,y};
    sound.play('dodge');
  }
  if(kind==='cast'&&player.focus>0){
    player.focus--;
    player.action={kind,t:0,trigger:false};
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
function strikeScout(amount,source){
  if(scout.hp<=0) return;
  scout.hp=Math.max(0,scout.hp-amount);
  recoil(scout,source,.36,235);
  scout.vx=scout.vy=0;scout.swing=-1;scout.recover=.14;
  scout.alert=scout.hp>0;
  if(!scout.hp){scout.drop=true;scout.dead=.25;scout.recover=0;}
  const direction=Math.atan2(scout.y-source.y,scout.x-source.x);
  burst('impact',scout.x-Math.cos(direction)*17,scout.y-50-Math.sin(direction)*17,.25,direction);
  if(!coopStarted)hitPause=.041;
  sound.play('hit');
}
function hurtPlayer(amount,source){
  if(player.action?.kind==='dodge'&&player.action.t<.26) return;
  const result=resolveGuard(player,source,amount);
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
  if(player.veil>0&&player.spell==='ward') { player.veil=0; amount=Math.ceil(amount*.25);burst('absorb',player.x,player.y-40,.40); }
  player.hp=Math.max(0,player.hp-amount);
  recoil(player,source,result.broken?.49:.36,209);
  player.action=null;
  player.vx=player.vy=0;
  burst('impact',player.x,player.y-52,.25);
  if(!coopStarted)hitPause=.053;
  sound.play('hurt');
  updateHud();
  if (!player.hp) {
    for(const id of ['hero-sheet','character','chart','rest','options']) if($(id).open)$(id).close();
    display('death');
    showLine('The ice claims another',runCheckpoint?'Return to the Last Watchfire.':'Rise again where your company fell.','Rise again');
    sound.state('crossing');
  }
}
function updateAction(dt){
  const current=player.action;
  if(!current) return;
  const blade=kit[player.weapon];
  const before=current.t;
  current.t+=dt;
  if(current.kind==='dodge') {
    if(current.t<.28) move(player,current.x*390*player.field.pace*dt,current.y*390*player.field.pace*dt);
    if(current.t>.36) player.action=null;
  } else if(current.kind==='attack'){
    if(current.t>blade.windup-.09&&current.t<blade.windup+.09)move(player,player.dx*95*dt,player.dy*95*dt);
    if (crossesContact(before,current.t,blade.windup)) {
      sound.play('strike');
      const angle=Math.atan2(player.dy,player.dx);
      burst(player.weapon,player.x+player.dx*51,player.y-35+player.dy*51,.25,angle);
      if(coopStarted){
        coop.send({kind:'effect',effect:player.weapon,angle});
        if(coop.role==='guest') coop.send({kind:'strike'});
      }
      if(!coopStarted||coop.role==='host') hitFrom(player);
    }
    if(current.t>=blade.end) player.action=null;
  } else {
    if(current.t>=.24&&!current.trigger){
      current.trigger=true;
      if(player.spell==='orb'){
        player.veil=0;
        player.reveal=11*player.field.duration;
      } else player.veil=(player.spell==='ward'?8:4.5)*player.field.duration;
      burst(player.spell,player.x,player.y-42,.63);
      if(coopStarted) coop.send({kind:'effect',effect:player.spell,angle:0});
      if(player.spell==='shadow'&&(!coopStarted||coop.role==='host')){scout.alert=false;scout.swing=-1;scout.recover=.4;}
    }
    if(current.t>.51) player.action=null;
  }
}
function burst(kind,x,y,length,angle=0){
  if(effects.length>=24) effects.shift();
  effects.push({kind,x,y,angle,life:length,max:length});
}
function hitFrom(who){
  const blade=kit[who.weapon];
  if(inArc(who,scout,blade.reach,who.field.arc)) strikeScout(blade.damage+who.field.melee,who);
}
function updateScout(dt) {
  applyRecoil(scout,dt);
  if (scout.hp<=0) {scout.dead=Math.max(0,scout.dead-dt);return;}
  const localTarget=state==='play'&&(player.veil<=0||player.spell!=='shadow');
  const remoteTarget=partner&&remoteReady&&!partner.hidden;
  const target=remoteTarget&&(!localTarget||distance(partner,scout)<distance(player,scout))?partner:player;
  const gap=distance(target,scout);
  const unseen=target===partner?!remoteTarget:!localTarget;
  const dot=(target.x-scout.x)*scout.dx+(target.y-scout.y)*scout.dy;
  const sight=(target.crouch?94:183)*target.field.sight;
  if(!scout.alert && !unseen && (gap<58 || (gap<sight && dot>gap*.18))) {
    scout.alert=true;sound.play('alert');notify('The Horde scout heard you');
  }
  if(scout.alert && (gap>360 || (distance(target,fire)<80 && gap>145))) scout.alert=false;
  scout.recover=Math.max(0,scout.recover-dt);
  if(scout.swing>=0) {
    const before=scout.swing;
    scout.swing+=dt;
    if(scout.swing>=scoutStrike.prepare&&scout.swing<scoutStrike.follow){
      const speed=scout.swing<scoutStrike.contact?114:46;
      move(scout,scout.dx*speed*dt,scout.dy*speed*dt);
    }
    if(crossesContact(before,scout.swing,scoutStrike.contact)){
      const angle=Math.atan2(scout.dy,scout.dx);
      burst('heavy',scout.x+scout.dx*45,scout.y-38+scout.dy*45,.24,angle);
      sound.play('strike');
      if(coopStarted)coop.send({kind:'scout-swing',angle});
      if(localTarget&&inArc(scout,player,scoutStrike.reach,.59))hurtPlayer(23,scout);
      if(remoteTarget&&inArc(scout,partner,scoutStrike.reach,.59))coop.send({kind:'hit',x:scout.x,y:scout.y});
    }
    if(scout.swing>=scoutStrike.end){scout.swing=-1;scout.recover=.20;}
    return;
  }
  if(scout.hurt>0 || scout.recover>0) return;
  if(scout.alert && !unseen && gap<81 && gap>1) {
    scout.dx=(target.x-scout.x)/gap;scout.dy=(target.y-scout.y)/gap;
    scout.vx=scout.vy=0;scout.swing=0;sound.play('alert');return;
  }
  const goal=scout.alert ? target : {x:route[scout.patrol][0],y:route[scout.patrol][1]};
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
  if($('rest').open||$('options').open||$('character').open||$('hero-sheet').open) {
    if(coopStarted&&remoteReady&&coop.role==='host')updateScout(dt);
    return;
  }
  if(hitPause>0){hitPause-=dt;return;}
  applyRecoil(player,dt);
  player.block=Math.max(0,player.block-dt);
  player.veil=Math.max(0,player.veil-dt);
  player.reveal=Math.max(0,player.reveal-dt);
  let x=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'))+stick.x;
  let y=Number(keys.has('KeyS')||keys.has('ArrowDown'))-Number(keys.has('KeyW')||keys.has('ArrowUp'))+stick.y;
  const n=Math.hypot(x,y);
  if(n>1){x/=n;y/=n;}
  const directed=n>.10&&!player.action&&player.hurt<=0&&player.block<=0;
  player.guard=!player.action&&player.hurt<=0&&player.stamina>=12&&(keys.has('KeyQ')||guardPointer!==null);
  const sprintHeld=keys.has('ShiftLeft')||keys.has('ShiftRight')||sprintPointer!==null;
  if(!sprintHeld)player.exhausted=false;
  player.sprint=directed&&sprintHeld&&!player.guard&&!player.exhausted&&player.stamina>=8;
  if(player.sprint)player.crouch=false;
  if(directed){player.dx=x/Math.min(n,1);player.dy=y/Math.min(n,1);}
  const speed=directed?(player.guard?74:player.crouch?95:player.sprint?286:196)*player.field.pace:0;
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
  if(!player.sprint&&!player.action&&!player.block&&player.hurt<=0&&!player.staminaDelay) player.stamina=Math.min(player.field.stamina,player.stamina+(player.guard?8:32)*dt);
  updateAction(dt);
  if(!coopStarted||(coop.role==='host'&&remoteReady)) updateScout(dt);
  for(let i=effects.length-1;i>=0;i--){
    effects[i].life-=dt;
    if(effects[i].life<=0) effects.splice(i,1);
  }
  if(now>=nextHud){
    nextHud=now+.1;
    updateHud();
    const kind=interaction();
    $('interact').hidden=!kind;
    if(kind) $('interact').textContent={watchfire:'Last Watchfire',dispatch:'Recover dispatch',drop:'Collect renown'}[kind];
    sound.state(scout.alert?'battle':'crossing');
  }
}

function direction(who) {
  if(Math.abs(who.dx)>Math.abs(who.dy)) return who.dx>0?1:3;
  return who.dy>0?0:2;
}
function poseSource(image,row,col,options={}) {
  const rows=options.rows??((image===playerArt?.recoil||image===partnerArt?.recoil)?2:4);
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
function hero(who=player){
  const other=who!==player;
  const art=other?partnerArt:playerArt;
  const x=other?who.viewX:who.x,y=other?who.viewY:who.y;
  if(!other&&['waking','intro','reveal','customization'].includes(state)){
    const key=state==='waking'?(wake<.52?0:1):state==='intro'?1:state==='reveal'&&wake<.48?2:3;
    actorFrame(introAtlas,0,key,x,y,143,{rows:1});
    return;
  }
  const d=direction(who);
  const alpha=((who.veil>0&&who.spell==='shadow')||who.hidden) ? .49 : 1;
  const opts={alpha};
  if(!other&&state==='death'){
    actorFrame(art.idle,2,0,x,y,143,opts);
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
    ctx.strokeText(who.name,x,y-137);ctx.fillText(who.name,x,y-137);ctx.restore();
  }
}
function enemy(){
  const remote=coopStarted&&coop.role==='guest';
  const x=remote?scout.viewX:scout.x,y=remote?scout.viewY:scout.y;
  const opts={flip:scout.dx>0};
  const heading=direction(scout);
  const vertical=heading===0||heading===2;
  const walkRows=heading===0?0:1;
  const swingRows=heading===0?2:3;
  if(!scout.hp) {
    actorFrame(atlas,3,3,x,y,136,{...opts,twist:1.18,alpha:scout.drop?.80:.40});
    if(scout.drop) paintEffect('marker',x,y-5,22,0,.82);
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
const effectFrames={sword:0,heavy:1,shadow:2,ward:3,orb:4,impact:5,absorb:6,marker:7};
function paintEffect(kind,x,y,size,angle,alpha){
  const frame=effectFrames[kind];
  if(frame===undefined||!alpha) return;
  const tileW=effectAtlas.width/4,tileH=effectAtlas.height/2;
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.globalAlpha=alpha;
  ctx.drawImage(effectAtlas,frame%4*tileW,Math.floor(frame/4)*tileH,tileW,tileH,-size/2,-size/2,size,size);
  ctx.restore();
}
function vfx(){
  for(const fx of effects){
    if(fx.life<=0) continue;
    const phase=1-fx.life/fx.max;
    const strike=fx.kind==='sword'||fx.kind==='heavy';
    const base=fx.kind==='heavy'?192:strike?146:fx.kind==='impact'?83:162;
    const envelope=Math.min(1,(1-phase)*2.8);
    paintEffect(fx.kind,fx.x,fx.y,base*(.58+phase*.7),fx.angle,envelope);
  }
}
function draw(){
  if(!drawTerrain||state==='start'||state==='title'||!viewport) return;
  const {width,height,scale}=viewport;
  camera.zoom=Math.max(width/1150,height/650,.58);
  camera.w=width/camera.zoom;
  camera.h=height/camera.zoom;
  const cinematic=['waking','intro','reveal','customization'].includes(state);
  camera.x=clamp(player.x-camera.w*.46,0,Math.max(0,world.width-camera.w));
  camera.y=clamp(player.y-camera.h*(cinematic?.36:.50),0,Math.max(0,world.height-camera.h));
  const zoom=camera.zoom*scale;
  ctx.setTransform(zoom,0,0,zoom,-camera.x*zoom,-camera.y*zoom);
  drawTerrain(ctx,camera,settings.quality==='low');
  const layers=[{y:player.y,render:()=>hero()}];
  if(!cinematic&&(!coopStarted||remoteReady)) layers.push({y:scout.y,render:enemy});
  if(!cinematic&&partner&&remoteReady) layers.push({y:partner.y,render:()=>hero(partner)});
  layers.sort((a,b)=>a.y-b.y);
  for(const layer of layers) layer.render();
  vfx();
  if(player.reveal>0&&scout.hp>0){
    const x=clamp(scout.x,camera.x+42,camera.x+camera.w-42);
    const y=clamp(scout.y-138,camera.y+94,camera.y+camera.h-100);
    paintEffect('marker',x,y,38,0,.85);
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
    if(state!=='title'&&state!=='start'&&!viewport) resize();
    if(!$('options').open||coopStarted) tick(dt);
    if(coopStarted&&state==='play'&&now>=nextPacket) transmit();
    const blend=1-Math.exp(-19*dt);
    if(partner){
      const x=partner.viewX,y=partner.viewY;
      partner.viewX+=(partner.x-partner.viewX)*blend;partner.viewY+=(partner.y-partner.viewY)*blend;
      partner.walk+=Math.hypot(partner.viewX-x,partner.viewY-y)/(partner.guard?68:partner.crouch?85:partner.sprint?146:116);
      if(partner.action)partner.action.t+=dt;
      partner.hurt=Math.max(0,partner.hurt-dt);partner.block=Math.max(0,partner.block-dt);
    }
    if(coopStarted&&coop.role==='guest'){
      const x=scout.viewX,y=scout.viewY;
      scout.viewX+=(scout.x-scout.viewX)*blend;scout.viewY+=(scout.y-scout.viewY)*blend;
      scout.walk+=Math.hypot(scout.viewX-x,scout.viewY-y)/91;
      if(scout.swing>=0)scout.swing+=dt;
      scout.hurt=Math.max(0,scout.hurt-dt);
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
const buttons={KeyC:'crouch',KeyJ:'attack',Space:'dodge',KeyK:'cast'};
const moves=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight']);
window.addEventListener('keydown',event=>{
  if(state==='start'&&(event.code==='Enter'||event.code==='Space')&&assetsReady){
    event.preventDefault();pressStart();return;
  }
  if(state!=='play'||$('rest').open||$('options').open||$('character').open||$('hero-sheet').open||/^(INPUT|SELECT)$/.test(event.target.tagName)) return;
  if(event.code==='Tab'&&!event.shiftKey&&event.target===canvas){event.preventDefault();openSheet();return;}
  if(moves.has(event.code)){event.preventDefault();keys.add(event.code);}
  if(event.code==='KeyQ'){event.preventDefault();keys.add(event.code);}
  if(event.code==='ShiftLeft'||event.code==='ShiftRight'){event.preventDefault();keys.add(event.code);}
  if(event.code==='Space'&&event.target.tagName==='BUTTON') return;
  if(buttons[event.code]){event.preventDefault();if(!event.repeat) action(buttons[event.code]);}
  if(event.code==='KeyE'&&!event.repeat) interact();
});
window.addEventListener('keyup',event=>keys.delete(event.code));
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
for(const button of document.querySelectorAll('[data-action]')) button.addEventListener('click',()=>action(button.dataset.action));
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
    if(coopStarted){
      const worldState={...scout};
      restore(runCheckpoint);
      Object.assign(scout,worldState);
      display('play');
    } else begin(runCheckpoint);
    return;
  }
  if(state==='dispatch'){display('play');return;}
  line++;
  if(line>=story.length){wake=0;display('reveal');return;}
  showLine('',story[line],line===story.length-1?'Draw back the blanket':'Continue');
});
$('weapon').addEventListener('change',event=>{player.weapon=event.target.value;restLabels();});
$('spell').addEventListener('change',event=>{player.spell=event.target.value;player.veil=0;restLabels();});
function restAtWatchfire(){
  player.fire=true;player.hp=maxHealth();player.stamina=player.field.stamina;player.focus=player.field.focus;player.action=null;player.veil=0;player.reveal=0;
  resetScout();
  restSave();
  restLabels();
  updateHud();
  sound.play('save');
  notify(storageOk?'Rested · Progress saved':'Rested · This browser could not save');
}
$('heal').addEventListener('click',()=>{
  if(coopStarted){
    if(!canRestTogether()){notify('Both heroes must be at the watchfire.');return;}
    coop.send({kind:coop.role==='guest'?'rest-request':'rest'});
    if(coop.role==='guest')return;
  }
  restAtWatchfire();
});
$('level').addEventListener('click',()=>{
  const cost=player.rank*2;
  if(player.renown<cost || player.rank>=12)return;
  player.renown-=cost;player.rank++;player.points+=gradeCost;
  restLabels();updateHud();sound.play('save');openSheet();
});
$('leave').addEventListener('click',()=>$('rest').close());
$('change-armor').addEventListener('click',()=>openCharacter('refit'));
$('rest').addEventListener('close',()=>{sound.state('crossing');clearInputs();canvas.focus({preventScroll:true});});
$('chart-button').addEventListener('click',()=>{
  const image=$('chart-image');
  if(!image.hasAttribute('src')) image.src=new URL('./assets/crossing-chart.webp',import.meta.url);
  $('chart').showModal();
});
$('close-chart').addEventListener('click',()=>$('chart').close());
$('settings').addEventListener('click',()=>{
  sound.start();clearInputs();$('return-title').hidden=state==='title';$('options').showModal();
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
  coop=null;coopConnected=false;coopStarted=false;remoteReady=false;partner=null;
  partnerLook='';remoteStrike=0;
}
function endCoop(){
  const active=coop;
  detachCoop();
  active?.close();
}
function canRestTogether(){
  return remoteReady&&partner&&distance(player,fire)<106&&distance(partner,fire)<106&&!scout.alert;
}
function transmit(){
  nextPacket=now+.075;
  const heroData=Object.fromEntries(['x','y','dx','dy','name','armor','crouch','moving','guard','sprint','hurt','block','weapon','rank','walk','stats'].map(key=>[key,player[key]]));
  heroData.hidden=player.veil>0&&player.spell==='shadow';
  heroData.action=player.action?.kind;
  heroData.heading=player.action?.heading;
  heroData.time=player.action?.t;
  const packet={kind:'state',hero:heroData};
  if(coop.role==='host')packet.scout={...scout};
  coop.send(packet);
}
function receiveCoop(packet){
  if(packet.kind==='start'&&coop.role==='guest'&&coopConnected&&!coopStarted){
    coopStarted=true;
    clearInviteAddress();
    $('coop').close();
    begin(null);
    return;
  }
  if(!coopStarted) return;
  if(packet.kind==='ready'){remoteReady=true;return;}
  if(packet.kind==='state'&&packet.hero){
    const data=packet.hero;
    if(![data.x,data.y,data.dx,data.dy].every(Number.isFinite))return;
    const armor=readArmor(data.armor);
    const look=Object.values(armor).join('/');
    if(partnerLook!==look){
      partnerLook=look;
      partnerArt=costume(armor);
    }
    partner={
      x:clamp(data.x,0,world.width),y:clamp(data.y,0,world.height),
      viewX:partner?.viewX??data.x,viewY:partner?.viewY??data.y,
      dx:clamp(data.dx,-1,1),dy:clamp(data.dy,-1,1),name:cleanName(data.name)||'Rotian scout',
      crouch:data.crouch===true,moving:data.moving===true,hidden:data.hidden===true,guard:data.guard===true,sprint:data.sprint===true,
      hurt:Number.isFinite(data.hurt)?clamp(data.hurt,0,.49):0,block:Number.isFinite(data.block)?clamp(data.block,0,.23):0,
      walk:partner?.walk??0,field:fieldValues(readStats(data.stats)),
      weapon:data.weapon==='heavy'?'heavy':'sword',
      rank:Number.isFinite(data.rank)?clamp(Math.floor(data.rank),1,12):1,
      action:['attack','dodge'].includes(data.action)?{kind:data.action,heading:[0,1,2,3].includes(data.heading)?data.heading:0,t:Number.isFinite(data.time)?clamp(data.time,0,1):0}:null
    };
    remoteReady=true;
    if(coop.role==='guest'&&packet.scout){
      for(const key of ['x','y','dx','dy','hp','swing','recover','hurt','vx','vy']) if(Number.isFinite(packet.scout[key]))scout[key]=packet.scout[key];
      for(const key of ['alert','drop']) scout[key]=packet.scout[key]===true;
    }
    return;
  }
  if(!remoteReady||!partner) return;
  if(packet.kind==='effect'&&['sword','heavy','shadow','ward','orb'].includes(packet.effect)){
    const strike=packet.effect==='sword'||packet.effect==='heavy';
    const angle=strike&&Number.isFinite(packet.angle)?packet.angle:0;
    burst(packet.effect,partner.x+(strike?Math.cos(angle)*51:0),partner.y-39+(strike?Math.sin(angle)*51:0),strike?.25:.6,angle);
    return;
  }
  if(coop.role==='host'){
    if(packet.kind==='strike'&&now>=remoteStrike){
      remoteStrike=now+kit[partner.weapon].end*.85;
      hitFrom(partner);
    }
    if(packet.kind==='loot'&&scout.drop&&distance(partner,scout)<72){
      scout.drop=false;
      coop.send({kind:'loot-granted'});
    }
    if(packet.kind==='rest-request'&&canRestTogether()){
      restAtWatchfire();
      coop.send({kind:'rest'});
    }
  }else{
    if(packet.kind==='scout-swing'&&Number.isFinite(packet.angle)){
      const x=scout.viewX+Math.cos(packet.angle)*45,y=scout.viewY-38+Math.sin(packet.angle)*45;
      burst('heavy',x,y,.24,packet.angle);sound.play('strike');
    }
    if(packet.kind==='hit'&&state==='play'&&[packet.x,packet.y].every(Number.isFinite))hurtPlayer(23,packet);
    if(packet.kind==='rest'&&distance(player,fire)<110)restAtWatchfire();
    if(packet.kind==='loot-granted'){player.renown+=2;sound.play('panel');notify('Recovered 2 renown');}
  }
}
function clearInviteAddress(){
  const url=new URL(location.href);
  if(!url.searchParams.has('room'))return;
  url.searchParams.delete('room');
  history.replaceState(null,'',url);
}
function connectLobby(role,secret){
  $('coop-status').textContent=role==='host'?'Creating a private room…':'Connecting to the host…';
  $('input-label').hidden=true;
  $('coop-submit').hidden=true;
  try{
    const active=createLinkedCoop(role,secret,{
      available(){
        if(coop!==active||role!=='host')return;
        $('coop-output').value=createInvite(secret);
        $('output-label').hidden=false;
        $('coop-copy').hidden=false;
        $('coop-status').textContent='Share this link with your partner. The crossing begins when they connect.';
      },
      opened(){
        if(coop!==active)return;
        coopConnected=true;
        if(role==='host'){
          if(!coop.send({kind:'start'})){active.close();return;}
          coopStarted=true;
          $('coop').close();
          begin(null);
        }else{
          $('coop-status').textContent='Connected. The crossing is starting…';
        }
      },
      receive(packet){if(coop===active)receiveCoop(packet);},
      closed(message){
        if(coop!==active)return;
        const inGame=coopStarted;
        detachCoop();
        if(inGame)notify(message+' Continuing solo.',4);
        else{
          $('coop-status').textContent=message;
          $('coop-copy').hidden=true;
          $('output-label').hidden=true;
          $('input-label').hidden=role==='host';
          $('coop-submit').hidden=role==='host';
        }
      }
    });
    coop=active;
  }catch(error){
    $('coop-status').textContent=error.message;
  }
}
function openLobby(role,secret){
  endCoop();
  $('coop-title').textContent=role==='host'?'Host a crossing':'Join a crossing';
  $('coop-input').value='';
  $('coop-output').value='';
  $('output-label').hidden=true;
  $('coop-copy').hidden=true;
  $('coop-copy').textContent='Copy invite link';
  $('input-label').hidden=role==='host'||Boolean(secret);
  $('coop-submit').hidden=role==='host'||Boolean(secret);
  $('coop-status').textContent='Open an invite link to join automatically, or paste it here.';
  $('coop').showModal();
  if(role==='host')connectLobby(role,crypto.randomUUID().replaceAll('-',''));
  else if(secret)connectLobby(role,secret);
}
$('host').addEventListener('click',()=>{sound.start();openLobby('host');});
$('join').addEventListener('click',()=>{sound.start();openLobby('guest');});
$('coop-back').addEventListener('click',()=>{endCoop();clearInviteAddress();$('coop').close();});
$('coop').addEventListener('cancel',()=>{endCoop();clearInviteAddress();});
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
Promise.all(['terrain-overview','actors','motion','wake-sequence','effects','hero-stride','hero-guard','hero-recoil','scout-combat','scout-vertical','hero-guard-walk','hero-sprint'].map(file=>loadImage('./assets/'+file+'.webp'))).then(([overview,sprites,motion,intro,visualEffects,stride,guard,recoil,scoutArt,verticalArt,guardWalk,sprintArt])=>{
  atlas=sprites;motionAtlas=motion;introAtlas=intro;effectAtlas=visualEffects;
  strideAtlas=stride;guardAtlas=guard;recoilAtlas=recoil;scoutAtlas=scoutArt;scoutVertical=verticalArt;
  guardWalkAtlas=guardWalk;sprintAtlas=sprintArt;
  drawTerrain=terrainRenderer(overview);
  updateAppearance();
  assetsReady=true;
  updateTitle();
  $('loading').textContent='';
  const invite=roomFromLink(location.href);
  if(invite)openLobby('guest',invite);
}).catch(error=>{
  console.error(error);
  $('loading').textContent='The crossing failed to load. Reload to retry.';
});
requestAnimationFrame(frame);
