import {createSoundscape} from './audio.mjs';
import {clamp,loadImage,terrainRenderer,world} from './terrain.mjs';

const $ = id => document.getElementById(id);
const sound = createSoundscape();
const canvas = $('world'), ctx = canvas.getContext('2d',{alpha:false});
const saveKey = 'ih-winter-crossing.v1', settingsKey = 'ih-winter-crossing.settings.v1';
const startPoint = {x:448,y:378}, fire = {x:1266,y:368};
const kit = {sword:{damage:25,reach:96,cost:22,windup:.18,end:.50},heavy:{damage:41,reach:114,cost:34,windup:.32,end:.72}};
const paints = [
  {name:'Glacier',color:'#329a9d',hue:178},
  {name:'Oxblood',color:'#ac4955',hue:350},
  {name:'Burnished gold',color:'#c99754',hue:36},
  {name:'Nightwatch',color:'#555f9a',hue:231}
];
const walls = [[144,184,210,135],[957,216,139,100],[1098,126,322,179],[1402,240,95,133],[22,772,211,237],[1340,724,185,285]];
const camera = {x:0,y:0,w:0,h:0,zoom:1};
const keys = new Set(), stick = {id:null,x:0,y:0};
const player = {x:startPoint.x,y:startPoint.y,hp:100,stamina:100,focus:3,rank:1,renown:0,weapon:'sword',spell:'shadow',paint:0,scavenged:false,fire:false,dx:1,dy:0,crouch:false,moving:false,action:null,step:0,hurt:0,veil:0,reveal:0};
const scout = {x:822,y:414,dx:-1,dy:0,hp:71,alert:false,wind:0,recover:0,hurt:0,dead:0,patrol:0,drop:false};
const route = [[822,414],[954,533],[743,572],[680,439]];
const story = [
  'The snow had nearly covered them all.',
  'Draegath ordered the company to hold until Hornbach’s Fullers arrived. Their horns never came.',
  'One watchfire still burns. Recover the company dispatch. Rotia needs to know where the line broke.'
];
const effects = [];
let state = 'title', wake = 0, line = 0, last = performance.now(), now = 0, nextHud = 0;
let noticeUntil = 0, drawTerrain, atlas, paletteAtlas, viewport, assetsReady = false, storageOk = true, runCheckpoint = null;

function read(key) {
  try { return JSON.parse(localStorage.getItem(key)); }
  catch { return null; }
}
function write(key,payload) {
  try { localStorage.setItem(key,JSON.stringify(payload)); return true; }
  catch { return false; }
}
function readCampaign() {
  const value = read(saveKey);
  if (value?.version !== 1 || !value.fire) return null;
  return {
    fire:true,rank:clamp(Math.floor(Number(value.rank)||1),1,12),
    renown:clamp(Math.floor(Number(value.renown)||0),0,9999),
    weapon:value.weapon === 'heavy' ? 'heavy' : 'sword',
    spell:['ward','orb'].includes(value.spell) ? value.spell : 'shadow',
    scavenged:value.scavenged === true,
    paint:clamp(Math.floor(Number(value.paint)||0),0,paints.length-1)
  };
}
const initial = read(settingsKey);
const settings = {
  quality:initial?.quality === 'low' ? 'low' : 'auto',
  music:Number.isFinite(initial?.music) ? clamp(initial.music,0,1) : .65,
  sound:Number.isFinite(initial?.sound) ? clamp(initial.sound,0,1) : .75,
  paint:clamp(Math.floor(Number(initial?.paint)||0),0,3)
};
player.paint = settings.paint;
function saveOptions() { write(settingsKey,settings); }
function restSave() {
  runCheckpoint = {version:1,fire:true,rank:player.rank,renown:player.renown,weapon:player.weapon,spell:player.spell,paint:player.paint,scavenged:player.scavenged};
  storageOk = write(saveKey,runCheckpoint);
  $('resume').hidden = !storageOk && !readCampaign();
  return storageOk;
}
function restore(saved) {
  Object.assign(player,{
    x:saved ? fire.x : startPoint.x, y:saved ? fire.y+57 : startPoint.y,
    stamina:100,focus:3,rank:1,renown:0,weapon:'sword',spell:'shadow',paint:settings.paint,
    scavenged:false,fire:false,dx:1,dy:0,crouch:false,moving:false,action:null,step:0,hurt:0,veil:0,reveal:0
  },saved ?? {});
  player.hp = maxHealth();
  resetScout();
  effects.length = 0;
  updateSwatches();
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
  if (next !== 'play') clearInputs();
  else canvas.focus({preventScroll:true});
}
function begin(saved) {
  if (!assetsReady) return;
  sound.start();
  runCheckpoint = saved;
  restore(saved);
  line = wake = 0;
  sound.state('crossing');
  display(saved ? 'play' : 'waking');
}
function showLine(speaker,words,label='Continue') {
  $('speaker').textContent = speaker;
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
  $('resources').textContent = 'Rank ' + player.rank + ' · ' + player.focus + ' focus · ' + player.renown + ' renown';
  document.querySelector('[data-action=crouch]').setAttribute('aria-pressed',String(player.crouch));
}
function updateSwatches() {
  paletteAtlas = player.paint ? makePalette(atlas,paints[player.paint].hue) : atlas;
  for (const button of document.querySelectorAll('.swatch')) button.setAttribute('aria-pressed',String(Number(button.dataset.paint) === player.paint));
}
function makePalette(image,hue) {
  if(!image) return null;
  const layer = document.createElement('canvas');
  layer.width=image.width; layer.height=image.height;
  const painter=layer.getContext('2d',{willReadFrequently:true});
  painter.drawImage(image,0,0);
  const colors=painter.getImageData(0,0,layer.width,Math.floor(layer.height*3/4));
  const data=colors.data;
  for(let i=0;i<data.length;i+=4) {
    const r=data[i],g=data[i+1],b=data[i+2],max=Math.max(r,g,b),min=Math.min(r,g,b),chroma=max-min;
    if (!data[i+3] || chroma<20 || max<35 || r>g || r>b) continue;
    const original = (max===g ? (b-r)/chroma+2 : (r-g)/chroma+4)*60;
    if(original<143 || original>213) continue;
    const section=hue/60,mid=chroma*(1-Math.abs(section%2-1));
    const [red,green,blue] = [[chroma,mid,0],[mid,chroma,0],[0,chroma,mid],[0,mid,chroma],[mid,0,chroma],[chroma,0,mid]][Math.floor(section)];
    data[i]=red+min; data[i+1]=green+min; data[i+2]=blue+min;
  }
  painter.putImageData(colors,0,0);
  return layer;
}
for (const palette of document.querySelectorAll('[data-palette]')) paints.forEach(({name,color},i)=>{
  const button=document.createElement('button');
  button.className='swatch';
  button.dataset.paint=i;
  button.title=name;
  button.setAttribute('aria-label',name);
  button.style.setProperty('--swatch',color);
  button.addEventListener('click',()=>{
    sound.start();
    player.paint=settings.paint=i;
    saveOptions();
    updateSwatches();
    sound.play('panel');
  });
  palette.append(button);
});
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
    scout.drop=false;
    player.renown+=2;
    sound.play('panel');
    notify('Recovered 2 renown');
  }
}
function action(kind) {
  if(state!=='play'||$('rest').open||$('options').open) return;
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
    player.action={kind,t:0};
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
  sound.play('hit');
}
function hurtPlayer(amount){
  if(player.action?.kind==='dodge'&&player.action.t<.26) return;
  if(player.veil>0&&player.spell==='ward') { player.veil=0; amount=Math.ceil(amount*.25); }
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
    if(current.t<.28) move(player,player.dx*390*dt,player.dy*390*dt);
    if(current.t>.36) player.action=null;
  } else if(current.kind==='attack'){
    if (current.t>=blade.windup && !current.trigger) {
      current.trigger=true;
      sound.play('strike');
      effects.push({kind:'slash',x:player.x,y:player.y-21,angle:Math.atan2(player.dy,player.dx),life:.19,max:.19});
      const gap=distance(player,scout);
      const dot=(scout.x-player.x)*player.dx+(scout.y-player.y)*player.dy;
      if(gap<blade.reach && dot>Math.max(-18,gap*.29)) strikeScout(blade.damage+(player.rank-1)*3);
    }
    if(current.t>=blade.end) player.action=null;
  } else {
    if(current.t>=.24&&!current.trigger){
      current.trigger=true;
      if(player.spell==='orb'){
        player.veil=0;
        player.reveal=11;
      } else player.veil=player.spell==='ward'?8:4.5;
      effects.push({kind:'spell',x:player.x,y:player.y-8,life:.54,max:.54,ward:player.spell==='ward'});
      if(player.spell==='shadow'){scout.alert=false;scout.wind=0;scout.recover=.4;}
    }
    if(current.t>.51) player.action=null;
  }
}
function updateScout(dt) {
  scout.hurt=Math.max(0,scout.hurt-dt);
  if (scout.hp<=0) {scout.dead=Math.max(0,scout.dead-dt);return;}
  const gap=distance(player,scout);
  const unseen=player.veil>0&&player.spell==='shadow';
  const dot=(player.x-scout.x)*scout.dx+(player.y-scout.y)*scout.dy;
  const sight=player.crouch ? 94 : 183;
  if(!scout.alert && !unseen && (gap<58 || (gap<sight && dot>gap*.18))) {
    scout.alert=true;sound.play('alert');notify('The Horde scout heard you');
  }
  if(scout.alert && (gap>360 || (distance(player,fire)<80 && gap>145))) scout.alert=false;
  scout.recover=Math.max(0,scout.recover-dt);
  if(scout.wind>0) {
    scout.wind-=dt;
    if(scout.wind<=0){
      scout.recover=.78;
      if(gap<90&&!unseen) hurtPlayer(23);
    }
    return;
  }
  if(scout.hurt>0 || scout.recover>0) return;
  if(scout.alert && gap<75) {
    scout.wind=.53;sound.play('alert');return;
  }
  const target=scout.alert ? player : {x:route[scout.patrol][0],y:route[scout.patrol][1]};
  const d=distance(scout,target);
  if(d<8 && !scout.alert){scout.patrol=(scout.patrol+1)%route.length;return;}
  if(d<1) return;
  scout.dx=(target.x-scout.x)/d;scout.dy=(target.y-scout.y)/d;
  const rate=scout.alert?139:71;
  move(scout,scout.dx*rate*dt,scout.dy*rate*dt);
}
function tick(dt){
  if(noticeUntil<=now) $('notice').textContent='';
  if(state==='waking'){
    wake+=dt;
    if(wake>=1.36){display('intro');showLine('The Winter Surge',story[0]);}
  }
  if(state!=='play'||$('rest').open||$('options').open) return;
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
  updateScout(dt);
  for(const fx of effects) fx.life-=dt;
  while(effects[0]?.life<=0) effects.shift();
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
  const cellW=image.width/4,cellH=image.height/4,width=height*cellW/cellH;
  ctx.save();
  ctx.translate(x,y);
  if(options.flip) ctx.scale(-1,1);
  if(options.twist) ctx.rotate(options.twist);
  ctx.globalAlpha=options.alpha??1;
  ctx.drawImage(image,col*cellW,row*cellH,cellW,cellH,-width/2,-height*.89,width,height);
  ctx.restore();
}
function hero(){
  let col=direction(player),row=(player.moving&&Math.floor(now*9)%2)?1:0;
  let scale=98,twist=0,flip=false,alpha=1;
  if(state==='waking'){row=2;col=wake<.42?0:1;}
  if(state==='death'){row=2;col=0;}
  if(player.crouch){row=2;col=2;flip=player.dx<0;if(player.moving) twist=Math.sin(now*14)*.063;}
  if(player.action?.kind==='attack'){row=2;col=3;flip=player.dx<0;}
  if(player.action?.kind==='dodge'){row=2;col=2;twist=player.dx*.52;flip=player.dx<0;alpha=.7;}
  if(player.hurt>0) twist=-player.dx*.20;
  if(player.veil>0&&player.spell==='shadow') alpha=.48;
  actorFrame(paletteAtlas,row,col,player.x,player.y,scale,{twist,flip,alpha});
}
function enemy(){
  const flip=scout.dx>0;
  if(!scout.hp) {
    actorFrame(atlas,3,3,scout.x,scout.y,100,{flip,twist:1.18,alpha:scout.drop?.80:.40});
    if(scout.drop){
      ctx.fillStyle='#efc587';
      ctx.fillRect(scout.x-2,scout.y-8,4,4);
    }
    return;
  }
  const col=scout.hurt>0?3:scout.wind>0?2:Math.floor(now*7)%2;
  actorFrame(atlas,3,col,scout.x,scout.y,100,{flip});
  if(scout.wind>0 || scout.alert){
    ctx.fillStyle=scout.wind>0?'#fca487':'#e7be86';
    ctx.beginPath();ctx.ellipse(scout.x,scout.y+2,26,10,0,0,Math.PI*2);ctx.globalAlpha=.45;ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=2;ctx.stroke();ctx.globalAlpha=1;
  }
}
function vfx(){
  for(const fx of effects){
    if(fx.life<=0) continue;
    const progress=1-fx.life/fx.max;
    ctx.globalAlpha=1-progress;
    ctx.strokeStyle=fx.kind==='slash'?'#e7fcff':fx.ward?'#f5c48c':'#a0a6ff';
    ctx.lineWidth=fx.kind==='slash'?6*(1-progress)+1:2;
    ctx.beginPath();
    if(fx.kind==='slash') ctx.arc(fx.x,fx.y,56+progress*32,fx.angle-.83+progress*.5,fx.angle+.92+progress*.5);
    else ctx.ellipse(fx.x,fx.y,22+progress*93,10+progress*52,0,0,Math.PI*2);
    ctx.stroke();
  }
  ctx.globalAlpha=1;
}
function draw(){
  if(!drawTerrain||state==='title'||!viewport) return;
  const {width,height,scale}=viewport;
  camera.zoom=Math.max(width/1150,height/650,.58);
  camera.w=width/camera.zoom;
  camera.h=height/camera.zoom;
  camera.x=clamp(player.x-camera.w*.46,0,Math.max(0,world.width-camera.w));
  camera.y=clamp(player.y-camera.h*(state==='waking'||state==='intro'?.36:.50),0,Math.max(0,world.height-camera.h));
  const zoom=camera.zoom*scale;
  ctx.setTransform(zoom,0,0,zoom,-camera.x*zoom,-camera.y*zoom);
  drawTerrain(ctx,camera,settings.quality==='low');
  if(scout.y<player.y){enemy();hero();}else{hero();enemy();}
  vfx();
  if(player.reveal>0 && scout.hp>0) {
    const x=clamp(scout.x,camera.x+42,camera.x+camera.w-42);
    const y=clamp(scout.y-108,camera.y+94,camera.y+camera.h-100);
    ctx.fillStyle='#c5b6ff';
    ctx.strokeStyle='#28305d';
    ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(x,y-12);ctx.lineTo(x+10,y);ctx.lineTo(x,y+12);ctx.lineTo(x-10,y);ctx.closePath();ctx.fill();ctx.stroke();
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
    if(!$('options').open) tick(dt);
    draw();
  }
  requestAnimationFrame(frame);
}
const buttons={KeyC:'crouch',KeyJ:'attack',Space:'dodge',KeyK:'cast'};
const moves=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight']);
window.addEventListener('keydown',event=>{
  if(state!=='play'||$('rest').open||$('options').open||/^(INPUT|SELECT)$/.test(event.target.tagName)) return;
  if(moves.has(event.code)){event.preventDefault();keys.add(event.code);}
  if(event.code==='Space'&&event.target.tagName==='BUTTON') return;
  if(buttons[event.code]){event.preventDefault();if(!event.repeat) action(buttons[event.code]);}
  if(event.code==='KeyE'&&!event.repeat) interact();
});
window.addEventListener('keyup',event=>keys.delete(event.code));
window.addEventListener('blur',clearInputs);
window.addEventListener('resize',resize);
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
$('resume').addEventListener('click',()=>begin(readCampaign()));
$('next').addEventListener('click',()=>{
  if(state==='death'){begin(runCheckpoint);return;}
  if(state==='dispatch'){display('play');return;}
  line++;
  if(line>=story.length){display('play');return;}
  showLine('The Winter Surge',story[line]);
});
$('weapon').addEventListener('change',event=>{player.weapon=event.target.value;restLabels();});
$('spell').addEventListener('change',event=>{player.spell=event.target.value;player.veil=0;restLabels();});
$('heal').addEventListener('click',()=>{
  player.fire=true;player.hp=maxHealth();player.stamina=100;player.focus=3;player.action=null;player.veil=0;player.reveal=0;
  resetScout();
  restSave();
  restLabels();
  updateHud();
  sound.play('save');
  notify(storageOk?'Rested · Progress saved':'Rested · This browser could not save');
});
$('level').addEventListener('click',()=>{
  const cost=player.rank*2;
  if(player.renown<cost || player.rank>=12)return;
  player.renown-=cost;player.rank++;player.hp+=12;
  restLabels();updateHud();sound.play('save');
});
$('leave').addEventListener('click',()=>$('rest').close());
$('rest').addEventListener('close',()=>{sound.state('crossing');clearInputs();canvas.focus({preventScroll:true});});
$('chart-button').addEventListener('click',()=>{
  const image=$('chart-image');
  if(!image.hasAttribute('src')) image.src=new URL('./assets/crossing-chart.webp',import.meta.url);
  $('chart').showModal();
});
$('close-chart').addEventListener('click',()=>$('chart').close());
$('settings').addEventListener('click',()=>{
  sound.start();clearInputs();$('options').showModal();
});
$('close-settings').addEventListener('click',()=>$('options').close());
$('options').addEventListener('close',()=>{
  if(['intro','dispatch','death'].includes(state))$('next').focus();
  else if(state==='play') canvas.focus({preventScroll:true});
  else $('settings').blur();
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
Promise.all([loadImage('./assets/terrain-overview.webp'),loadImage('./assets/actors.webp')]).then(([overview,sprites])=>{
  atlas=sprites;drawTerrain=terrainRenderer(overview);
  updateSwatches();
  assetsReady=true;
  $('begin').disabled=false;
  $('resume').hidden=!readCampaign();
  $('loading').textContent='';
}).catch(error=>{
  console.error(error);
  $('loading').textContent='The crossing failed to load. Reload to retry.';
});
requestAnimationFrame(frame);
