import {createSoundscape} from './audio.mjs?v=2';
import {clamp,loadImage,terrainRenderer,world} from './terrain.mjs';
import {armorChoices,cleanName,createSaveBook,portraits,readArmor} from './saves.mjs';
import {recolor} from './appearance.mjs';
import {createCoop} from './coop.mjs';

const $ = id => document.getElementById(id);
const sound = createSoundscape();
const canvas = $('world'), ctx = canvas.getContext('2d',{alpha:false});
const settingsKey = 'ih-winter-crossing.settings.v1';
const book = createSaveBook(getStorage());
const startPoint = {x:448,y:378}, fire = {x:1266,y:368};
const kit = {sword:{damage:25,reach:96,cost:22,windup:.18,end:.50},heavy:{damage:41,reach:114,cost:34,windup:.32,end:.72}};
const walls = [[144,184,210,135],[957,216,139,100],[1098,126,322,179],[1402,240,95,133],[22,772,211,237],[1340,724,185,285]];
const camera = {x:0,y:0,w:0,h:0,zoom:1};
const keys = new Set(), stick = {id:null,x:0,y:0};
const player = {x:startPoint.x,y:startPoint.y,hp:100,stamina:100,focus:3,id:'',name:'',armor:readArmor(),portrait:'neutral',rank:1,renown:0,weapon:'sword',spell:'shadow',scavenged:false,fire:false,dx:1,dy:0,crouch:false,moving:false,action:null,step:0,hurt:0,veil:0,reveal:0};
const scout = {x:822,y:414,dx:-1,dy:0,hp:71,alert:false,wind:0,recover:0,hurt:0,dead:0,patrol:0,drop:false};
const route = [[822,414],[954,533],[743,572],[680,439]];
const story = [
  'The snow had nearly covered them all.',
  'Draegath ordered the company to hold until Hornbach’s Fullers arrived. Their horns never came.',
  'One watchfire still burns. Recover the company dispatch. Rotia needs to know where the line broke.'
];
const effects = [];
let state = 'title', wake = 0, line = 0, last = performance.now(), now = 0, nextHud = 0;
let noticeUntil = 0, drawTerrain, atlas, motionAtlas, introAtlas, effectAtlas, paletteAtlas, paletteMotion, viewport;
let assetsReady=false, storageOk=true, runCheckpoint=null, characterOrigin='new', appearanceDraft, portraitRevision=0;
let coop=null, coopConnected=false, coopStarted=false, remoteReady=false, partner=null, partnerAtlas=null, partnerMotion=null, nextPacket=0;
let partnerLook='', remoteStrike=0;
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
  sound:Number.isFinite(initial?.sound) ? clamp(initial.sound,0,1) : .75
};
function saveOptions() { write(settingsKey,settings); }
function restSave() {
  runCheckpoint = Object.fromEntries(['id','name','armor','portrait','fire','rank','renown','weapon','spell','scavenged'].map(k=>[k,player[k]]));
  storageOk=book.save(runCheckpoint);
  updateTitle();
  return storageOk;
}
function updateTitle() {
  const available=book.all();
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
    id:saved?.id??crypto.randomUUID(),name:'',armor:readArmor(),portrait:'neutral',stamina:100,focus:3,rank:1,renown:0,weapon:'sword',spell:'shadow',
    scavenged:false,fire:false,dx:1,dy:0,crouch:false,moving:false,action:null,step:0,hurt:0,veil:0,reveal:0
  },saved ?? {});
  player.hp = maxHealth();
  resetScout();
  effects.length = 0;
  updateAppearance();
  updateHud();
}
function resetScout() {
  Object.assign(scout,{x:822,y:414,dx:-1,dy:0,hp:71,alert:false,wind:0,recover:0,hurt:0,dead:0,patrol:0,drop:false});
}
function maxHealth() { return 100 + 12*(player.rank-1); }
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
  stick.id = null;
  stick.x = stick.y = 0;
  $('stick').firstElementChild.style.transform='';
}
function display(next) {
  state = next;
  $('cover').hidden = next !== 'title';
  canvas.hidden = next === 'title';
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
  const health = Math.round(player.hp / maxHealth() * 100), stamina = Math.floor(player.stamina);
  for (const [name,value] of [['health',health],['stamina',stamina]]) {
    const bar = document.querySelector('.'+name);
    bar.setAttribute('aria-valuenow',String(value));
    bar.firstElementChild.style.transform = 'scaleX(' + value/100 + ')';
  }
  $('objective').textContent = player.fire ? 'Last Watchfire secured' : player.scavenged ? 'Reach the watchfire' : 'Recover the company dispatch';
  $('hero-name').textContent=player.name;
  $('resources').textContent = 'Rank ' + player.rank + ' · ' + player.focus + ' focus · ' + player.renown + ' renown';
  document.querySelector('[data-action=crouch]').setAttribute('aria-pressed',String(player.crouch));
}
function updateAppearance(){
  if(!atlas||!motionAtlas) return;
  paletteAtlas=recolor(atlas,player.armor,{heroRows:true});
  paletteMotion=recolor(motionAtlas,player.armor);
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
  const form=$('character-form');
  form.elements.namedItem('portrait').value=appearanceDraft.portrait;
  for(const [part,value] of Object.entries(appearanceDraft.armor)) form.elements.namedItem(part).value=value;
  $('character').showModal();
  void drawPortrait();
}
makeArmorOptions();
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
    restSave();
    display('play');
    if(coopStarted) coop.send({kind:'ready'});
  }
  updateHud();
});
$('character-name').addEventListener('input',event=>event.target.setCustomValidity(''));
function restLabels(){
  $('weapon').value=player.weapon;
  $('weapon').options[1].disabled=!player.scavenged;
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
  $('rest-info').textContent='Rank '+player.rank+' · '+player.renown+' renown'+(player.rank===12 ? ' · Highest rank' : ' · Next rank costs '+cost);
}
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
  if(state!=='play'||$('rest').open||$('options').open||$('character').open) return;
  if(kind==='crouch' && !player.action) { player.crouch=!player.crouch;updateHud();return; }
  if(player.action || player.hurt>.11) return;
  const blade=kit[player.weapon];
  if(kind==='attack' && player.stamina>=blade.cost){
    player.stamina-=blade.cost;
    player.action={kind,t:0,trigger:false};
  }
  if(kind==='dodge'&&player.stamina>=25){
    player.stamina-=25;
    player.crouch=false;
    const heading=direction(player);
    const [x,y]=[[0,1],[1,0],[0,-1],[-1,0]][heading];
    player.action={kind,t:0,heading,x,y};
    sound.play('dodge');
  }
  if(kind==='cast'&&player.focus>0){
    player.focus--;
    player.action={kind,t:0,trigger:false};
    sound.play('spell');
  }
}
function strikeScout(amount){
  if(scout.hp<=0) return;
  scout.hp=Math.max(0,scout.hp-amount);
  scout.hurt=.18;
  scout.alert=scout.hp>0;
  if(!scout.hp){scout.drop=true;scout.dead=.25;scout.wind=0;scout.recover=0;}
  burst('impact',scout.x,scout.y-37,.27);
  sound.play('hit');
}
function hurtPlayer(amount){
  if(player.action?.kind==='dodge'&&player.action.t<.26) return;
  if(player.veil>0&&player.spell==='ward') { player.veil=0; amount=Math.ceil(amount*.25);burst('absorb',player.x,player.y-40,.40); }
  player.hp=Math.max(0,player.hp-amount);
  player.hurt=.28;
  if(player.action?.kind==='attack' && !player.action.trigger) player.action=null;
  sound.play('hurt');
  if (!player.hp) {
    display('death');
    showLine('The ice claims another',runCheckpoint?'Return to the Last Watchfire.':'Rise again where your company fell.','Rise again');
    sound.state('crossing');
  }
}
function updateAction(dt){
  const current=player.action;
  if(!current) return;
  const blade=kit[player.weapon];
  current.t+=dt;
  if(current.kind==='dodge') {
    if(current.t<.28) move(player,current.x*390*dt,current.y*390*dt);
    if(current.t>.36) player.action=null;
  } else if(current.kind==='attack'){
    if (current.t>=blade.windup && !current.trigger) {
      current.trigger=true;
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
        player.reveal=11;
      } else player.veil=player.spell==='ward'?8:4.5;
      burst(player.spell,player.x,player.y-42,.63);
      if(coopStarted) coop.send({kind:'effect',effect:player.spell,angle:0});
      if(player.spell==='shadow'&&(!coopStarted||coop.role==='host')){scout.alert=false;scout.wind=0;scout.recover=.4;}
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
  const gap=distance(who,scout);
  const dot=(scout.x-who.x)*who.dx+(scout.y-who.y)*who.dy;
  if(gap<blade.reach&&dot>Math.max(-18,gap*.29)) strikeScout(blade.damage+(who.rank-1)*3);
}
function updateScout(dt) {
  scout.hurt=Math.max(0,scout.hurt-dt);
  if (scout.hp<=0) {scout.dead=Math.max(0,scout.dead-dt);return;}
  const localTarget=state==='play'&&(player.veil<=0||player.spell!=='shadow');
  const remoteTarget=partner&&remoteReady&&!partner.hidden;
  const target=remoteTarget&&(!localTarget||distance(partner,scout)<distance(player,scout))?partner:player;
  const gap=distance(target,scout);
  const unseen=target===partner?!remoteTarget:!localTarget;
  const dot=(target.x-scout.x)*scout.dx+(target.y-scout.y)*scout.dy;
  const sight=target.crouch ? 94 : 183;
  if(!scout.alert && !unseen && (gap<58 || (gap<sight && dot>gap*.18))) {
    scout.alert=true;sound.play('alert');notify('The Horde scout heard you');
  }
  if(scout.alert && (gap>360 || (distance(target,fire)<80 && gap>145))) scout.alert=false;
  scout.recover=Math.max(0,scout.recover-dt);
  if(scout.wind>0) {
    scout.wind-=dt;
    if(scout.wind<=0){
      scout.recover=.78;
      if(gap<90&&!unseen){
        if(target===partner) coop?.send({kind:'hit'});
        else hurtPlayer(23);
      }
    }
    return;
  }
  if(scout.hurt>0 || scout.recover>0) return;
  if(scout.alert && gap<75) {
    scout.wind=.53;sound.play('alert');return;
  }
  const goal=scout.alert ? target : {x:route[scout.patrol][0],y:route[scout.patrol][1]};
  const d=distance(scout,goal);
  if(d<8 && !scout.alert){scout.patrol=(scout.patrol+1)%route.length;return;}
  if(d<1) return;
  scout.dx=(goal.x-scout.x)/d;scout.dy=(goal.y-scout.y)/d;
  const rate=scout.alert?139:71;
  move(scout,scout.dx*rate*dt,scout.dy*rate*dt);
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
  if($('rest').open||$('options').open||$('character').open) {
    if(coopStarted&&remoteReady&&coop.role==='host')updateScout(dt);
    return;
  }
  player.hurt=Math.max(0,player.hurt-dt);
  player.veil=Math.max(0,player.veil-dt);
  player.reveal=Math.max(0,player.reveal-dt);
  let x=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'))+stick.x;
  let y=Number(keys.has('KeyS')||keys.has('ArrowDown'))-Number(keys.has('KeyW')||keys.has('ArrowUp'))+stick.y;
  const n=Math.hypot(x,y);
  if(n>1){x/=n;y/=n;}
  player.moving=n>.10 && !player.action;
  if(player.moving){
    player.dx=x/Math.min(n,1);player.dy=y/Math.min(n,1);
    const speed=player.crouch?95:196;
    move(player,x*speed*dt,y*speed*dt);
    player.step+=dt;
    if(player.step>(player.crouch?.41:.28)){
      player.step=0;
      sound.play(player.crouch||player.y>730?'snow':'step');
    }
  }
  if(!player.action) player.stamina=Math.min(100,player.stamina+32*dt);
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
function actorFrame(image,row,col,x,y,height,options={}) {
  const cellW=image.width/4,cellH=image.height/(options.rows??4),width=height*cellW/cellH;
  ctx.save();
  ctx.translate(x,y);
  if(options.flip) ctx.scale(-1,1);
  if(options.twist) ctx.rotate(options.twist);
  ctx.globalAlpha=options.alpha??1;
  ctx.drawImage(image,col*cellW,row*cellH,cellW,cellH,-width/2,-height*.89,width,height);
  ctx.restore();
}
function hero(who=player){
  const other=who!==player;
  const regular=other?partnerAtlas:paletteAtlas,movement=other?partnerMotion:paletteMotion;
  if(!other&&['waking','intro','reveal','customization'].includes(state)){
    const key=state==='waking'?(wake<.52?0:1):state==='intro'?1:state==='reveal'&&wake<.48?2:3;
    actorFrame(introAtlas,0,key,who.x,who.y,143,{rows:1});
    return;
  }
  const facing=direction(who);
  let col=facing,row=who.moving&&Math.floor(now*9)%2?1:0,image=regular,twist=0,flip=false,alpha=1;
  if(!other&&state==='death'){row=2;col=0;}
  if(who.crouch){
    image=movement;
    row=who.moving?1+(Math.floor(now*9)%2):0;
  }
  if(who.action?.kind==='attack'){image=regular;row=2;col=3;flip=who.dx<0;}
  if(who.action?.kind==='dodge'){image=movement;row=3;col=who.action.heading??facing;}
  if(who.hurt>0) twist=-who.dx*.14;
  if((who.veil>0&&who.spell==='shadow')||who.hidden) alpha=.49;
  actorFrame(image,row,col,who.x,who.y,143,{twist,flip,alpha});
  if(other){
    ctx.save();ctx.font='600 13px system-ui';ctx.textAlign='center';ctx.lineWidth=3;
    ctx.strokeStyle='#091221';ctx.fillStyle='#c5daff';
    ctx.strokeText(who.name,who.x,who.y-137);ctx.fillText(who.name,who.x,who.y-137);ctx.restore();
  }
}
function enemy(){
  const flip=scout.dx>0;
  if(!scout.hp) {
    actorFrame(atlas,3,3,scout.x,scout.y,136,{flip,twist:1.18,alpha:scout.drop?.80:.40});
    if(scout.drop) paintEffect('marker',scout.x,scout.y-5,22,0,.82);
    return;
  }
  const moving=scout.wind<=0&&scout.recover<=0;
  const col=scout.hurt>0?3:scout.wind>0?2:moving&&Math.floor(now*7)%2?1:0;
  actorFrame(atlas,3,col,scout.x,scout.y,136,{flip});
  if(scout.wind>0) paintEffect('marker',scout.x,scout.y-125,22,0,.74);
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
  if(!drawTerrain||state==='title'||!viewport) return;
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
  const dt=Math.min(.05,Math.max(0,(timestamp-last)/1000));last=timestamp;
  if(!document.hidden){
    now+=dt;
    if(state!=='title'&&!viewport) resize();
    if(!$('options').open||coopStarted) tick(dt);
    if(coopStarted&&state==='play'&&now>=nextPacket) transmit();
    draw();
  }
  requestAnimationFrame(frame);
}
const buttons={KeyC:'crouch',KeyJ:'attack',Space:'dodge',KeyK:'cast'};
const moves=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight']);
window.addEventListener('keydown',event=>{
  if(state!=='play'||$('rest').open||$('options').open||$('character').open||/^(INPUT|SELECT)$/.test(event.target.tagName)) return;
  if(moves.has(event.code)){event.preventDefault();keys.add(event.code);}
  if(event.code==='Space'&&event.target.tagName==='BUTTON') return;
  if(buttons[event.code]){event.preventDefault();if(!event.repeat) action(buttons[event.code]);}
  if(event.code==='KeyE'&&!event.repeat) interact();
});
window.addEventListener('keyup',event=>keys.delete(event.code));
window.addEventListener('blur',clearInputs);
window.addEventListener('resize',resize);
window.addEventListener('pointerdown',()=>{if(state==='title')sound.start();});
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
$('interact').addEventListener('click',interact);
$('begin').addEventListener('click',()=>begin(null));
$('resume').addEventListener('click',()=>{const saved=book.all()[0];if(saved)begin(saved);});
$('load').addEventListener('click',openSaves);
$('close-saves').addEventListener('click',()=>$('saves').close());
$('next').addEventListener('click',()=>{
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
  player.fire=true;player.hp=maxHealth();player.stamina=100;player.focus=3;player.action=null;player.veil=0;player.reveal=0;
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
  player.renown-=cost;player.rank++;player.hp+=12;
  restLabels();updateHud();sound.play('save');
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
  const heroData=Object.fromEntries(['x','y','dx','dy','name','armor','crouch','moving','weapon','rank'].map(key=>[key,player[key]]));
  heroData.hidden=player.veil>0&&player.spell==='shadow';
  heroData.action=player.action?.kind;
  heroData.heading=player.action?.heading;
  const packet={kind:'state',hero:heroData};
  if(coop.role==='host')packet.scout={...scout};
  coop.send(packet);
}
function receiveCoop(packet){
  if(packet.kind==='start'&&coop.role==='guest'&&coopConnected&&!coopStarted){
    coopStarted=true;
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
      partnerAtlas=recolor(atlas,armor,{heroRows:true});
      partnerMotion=recolor(motionAtlas,armor);
    }
    partner={
      x:clamp(data.x,0,world.width),y:clamp(data.y,0,world.height),
      dx:clamp(data.dx,-1,1),dy:clamp(data.dy,-1,1),name:cleanName(data.name)||'Rotian scout',
      crouch:data.crouch===true,moving:data.moving===true,hidden:data.hidden===true,
      weapon:data.weapon==='heavy'?'heavy':'sword',
      rank:Number.isFinite(data.rank)?clamp(Math.floor(data.rank),1,12):1,
      action:['attack','dodge'].includes(data.action)?{kind:data.action,heading:[0,1,2,3].includes(data.heading)?data.heading:0}:null
    };
    remoteReady=true;
    if(coop.role==='guest'&&packet.scout){
      for(const key of ['x','y','dx','dy','hp','wind','recover','hurt']) if(Number.isFinite(packet.scout[key]))scout[key]=packet.scout[key];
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
    if(packet.kind==='hit'&&state==='play')hurtPlayer(23);
    if(packet.kind==='rest'&&distance(player,fire)<110)restAtWatchfire();
    if(packet.kind==='loot-granted'){player.renown+=2;sound.play('panel');notify('Recovered 2 renown');}
  }
}
function showLobbyCode(text,caption){
  $('coop-output').value=text;
  $('output-caption').textContent=caption;
  $('output-label').hidden=false;
  $('coop-copy').hidden=false;
}
async function openLobby(role){
  endCoop();
  const modal=$('coop');
  $('coop-title').textContent=role==='host'?'Host a crossing':'Join a crossing';
  $('coop-status').textContent=role==='host'?'Preparing your invitation…':'Paste the invitation from the host.';
  $('coop-input').value='';
  $('output-label').hidden=true;
  $('coop-copy').hidden=true;
  $('input-label').hidden=role==='host';
  $('input-caption').textContent=role==='host'?'Partner’s reply code':'Host invitation code';
  $('coop-submit').textContent=role==='host'?'Connect partner':'Create reply';
  $('coop-submit').hidden=role==='host';
  $('coop-submit').disabled=false;
  $('coop-enter').hidden=true;
  modal.showModal();
  try{
    const active=createCoop(role,{
      opened(){
        if(coop!==active)return;
        coopConnected=true;
        $('input-label').hidden=true;$('coop-submit').hidden=true;$('output-label').hidden=true;$('coop-copy').hidden=true;
        $('coop-status').textContent=role==='host'?'Your partner has connected.':'Connected. Waiting for the host to begin.';
        $('coop-enter').hidden=role!=='host';
        $('coop-enter').textContent='Begin together';
      },
      receive(packet){if(coop===active)receiveCoop(packet);},
      closed(message){
        if(coop!==active)return;
        const inGame=coopStarted;
        detachCoop();
        if(inGame)notify(message+' Continuing solo.',4);
        else $('coop-status').textContent=message;
      }
    });
    coop=active;
    if(role==='host'){
      const code=await active.invite();
      if(coop!==active)return;
      showLobbyCode(code,'Your invitation code');
      $('coop-status').textContent='Send your invitation to your partner. Paste the reply they send back.';
      $('input-label').hidden=false;
      $('coop-submit').hidden=false;
    }
  }catch(error){
    if(modal.open)$('coop-status').textContent=error.message;
  }
}
$('host').addEventListener('click',()=>{sound.start();void openLobby('host');});
$('join').addEventListener('click',()=>{sound.start();void openLobby('guest');});
$('coop-back').addEventListener('click',()=>{endCoop();$('coop').close();});
$('coop').addEventListener('cancel',endCoop);
$('coop-copy').addEventListener('click',async()=>{
  try {await navigator.clipboard.writeText($('coop-output').value);$('coop-copy').textContent='Copied';}
  catch{$('coop-output').focus();$('coop-output').select();}
});
$('coop-submit').addEventListener('click',async()=>{
  const active=coop, code=$('coop-input').value;
  if(!active||!code.trim())return;
  $('coop-submit').disabled=true;
  try{
    if(active.role==='host'){
      await active.accept(code);
      if(coop===active&&!coopConnected)$('coop-status').textContent='Connecting to your partner…';
    }else{
      const reply=await active.answer(code);
      if(coop!==active)return;
      showLobbyCode(reply,'Your reply code');
      $('input-label').hidden=true;
      $('coop-submit').hidden=true;
      $('coop-status').textContent='Send this reply to the host so they can connect you.';
    }
  }catch(error){if(coop===active)$('coop-status').textContent=error.message;}
  finally{if(coop===active)$('coop-submit').disabled=false;}
});
$('coop-enter').addEventListener('click',()=>{
  if(coop?.role!=='host'||!coopConnected||!coop.send({kind:'start'}))return;
  coopStarted=true;
  $('coop').close();
  begin(null);
});
for(const id of ['quality','music','sound']){
  const input=$(id);
  input.value=settings[id];
  input.addEventListener('input',()=>{
    settings[id]=id==='quality'?input.value:Number(input.value);
    sound.volume(settings.music,settings.sound);saveOptions();resize();
  });
}
sound.volume(settings.music,settings.sound);
Promise.all(['terrain-overview','actors','motion','wake-sequence','effects'].map(file=>loadImage('./assets/'+file+'.webp'))).then(([overview,sprites,motion,intro,visualEffects])=>{
  atlas=sprites;motionAtlas=motion;introAtlas=intro;effectAtlas=visualEffects;
  drawTerrain=terrainRenderer(overview);
  updateAppearance();
  assetsReady=true;
  updateTitle();
  $('loading').textContent='';
}).catch(error=>{
  console.error(error);
  $('loading').textContent='The crossing failed to load. Reload to retry.';
});
requestAnimationFrame(frame);
