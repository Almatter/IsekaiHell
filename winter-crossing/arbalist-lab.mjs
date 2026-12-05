import {loadArbalist,createRigVisual,sampleArbalist,paintArbalist,rigPoint,motionSettings,savedMotion,motionKey} from './arbalist-rig.mjs?v=1';
import {clamp,loadImage,terrainRenderer,world} from './terrain.mjs?v=9';
import {createLightPlayer,sampleClip,attackProgress,makeLightScratch,paintLight} from './light-sprites.mjs?v=11';
import {crossesContact} from './combat.mjs?v=6';
import {weapons} from './progression.mjs?v=9';
import {createSoundscape} from './audio.mjs?v=7';

const $=id=>document.getElementById(id),canvas=$('field'),ctx=canvas.getContext('2d',{alpha:false});
const keys=new Set(),pointers=new Map(),weapon=weapons.crossbow;
const player={x:465,y:529,vx:0,vy:0,walk:0,attack:0,aiming:false};
const targets=Array.from({length:6},(_,i)=>({x:678+i%3*265,y:i<3?529:701,hit:0}));
const camera={x:0,y:0,w:0,h:0};
const tuning=[...document.querySelectorAll('.tuning input')];
const scratch=makeLightScratch(),legacy=createLightPlayer(null),sound=createSoundscape();
let config=savedMotion(),rig,legacyArt,actors,terrain,boltArt,enemyArt,fxArt;
let clock=0,last=0,fpsTime=0,fpsCount=0,queued=false,shot=null,hits=0,renderScale=1;
const show=text=>{$('status').textContent=text;};
function syncSettings(){
  for(const input of tuning){
    input.value=config[input.name];input.nextElementSibling.value=config[input.name];
  }
}
function updateSettings(raw){
  config=motionSettings(raw);syncSettings();
  try{localStorage.setItem(motionKey,JSON.stringify({version:1,settings:config}));}
  catch{$('tune-note').textContent='Browser storage unavailable. Export to keep changes.';}
}
syncSettings();
for(const input of tuning)input.oninput=()=>updateSettings({...config,[input.name]:Number(input.value)});
$('reset').onclick=()=>{updateSettings(null);$('tune-note').textContent='Motion reset.';};
$('export').onclick=()=>{
  const url=URL.createObjectURL(new Blob([JSON.stringify({version:1,settings:config},null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='arbalist-motion.json';a.click();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
};
$('import').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  try{
    if(file.size>4096)throw Error();
    const data=JSON.parse(await file.text());
    if(data.version!==1||!data.settings||typeof data.settings!=='object')throw Error();
    updateSettings(data.settings);$('tune-note').textContent='Motion settings loaded.';
  }catch{$('tune-note').textContent='Choose an exported arbalist motion file.';}
  e.target.value='';
};
const moves={KeyW:'up',ArrowUp:'up',KeyA:'left',ArrowLeft:'left',KeyS:'down',ArrowDown:'down',KeyD:'right',ArrowRight:'right'};
function play(name){if($('audio').checked)sound.play(name);}
$('audio').onchange=()=>{if($('audio').checked)sound.start();};
function fire(){if(actors&&!player.aiming)queued=true;}
window.addEventListener('keydown',event=>{
  if(!moves[event.code]&&event.code!=='Space'&&event.code!=='KeyJ')return;
  if(event.target.closest?.('input,select')||(!moves[event.code]&&event.target.closest?.('button,summary,a')))return;
  event.preventDefault();
  if(moves[event.code])keys.add(event.code);
  else if(!event.repeat)fire();
});
window.addEventListener('keyup',event=>keys.delete(event.code));
function releaseInput(){keys.clear();pointers.clear();queued=false;}
window.addEventListener('blur',releaseInput);
document.addEventListener('visibilitychange',()=>{if(document.hidden)releaseInput();});
for(const button of document.querySelectorAll('[data-move]')){
  button.addEventListener('pointerdown',event=>{
    button.setPointerCapture(event.pointerId);pointers.set(event.pointerId,button.dataset.move);
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(type,event=>pointers.delete(event.pointerId));
}
$('shoot').addEventListener('click',fire);
canvas.addEventListener('pointerdown',event=>{if(event.button===0)fire();});
function held(dir){
  for(const key of keys)if(moves[key]===dir)return true;
  for(const value of pointers.values())if(value===dir)return true;
  return false;
}
function update(dt){
  if(queued){queued=false;player.aiming=true;player.attack=0;show('Taking aim');}
  let fired=false;
  if(player.aiming){
    const before=player.attack;player.attack+=dt;
    if(crossesContact(before,player.attack,weapon.windup)){fired=true;play('strike');show('Bolt away');}
    if(player.attack>=weapon.end){
      player.aiming=false;show(hits?hits+' target '+(hits===1?'hit':'hits'):'Watch line ready');
    }
  }
  let dx=Number(held('right'))-Number(held('left')),dy=Number(held('down'))-Number(held('up'));
  const mag=Math.hypot(dx,dy);
  if(mag>1){dx/=mag;dy/=mag;}
  const response=1-Math.exp(-21*dt);
  player.vx+=(dx*188-player.vx)*response;player.vy+=(dy*164-player.vy)*response;
  if(player.aiming){player.vx=0;player.vy=0;}
  const oldX=player.x,oldY=player.y;
  player.x=clamp(player.x+player.vx*dt,310,1404);
  player.y=clamp(player.y+player.vy*dt,416,746);
  player.walk+=Math.hypot(player.x-oldX,player.y-oldY)/116;
  player.moving=Math.hypot(player.x-oldX,player.y-oldY)>dt*6;
  const visual=actors[0];
  if(rig)sampleArbalist(rig,visual,{...player,now:clock,windup:weapon.windup,end:weapon.end},config);
  if(shot){
    const before=shot.x;shot.x+=600*dt;
    for(const target of targets){
      if(before<=target.x&&shot.x+52>=target.x&&Math.abs(target.y-shot.lane)<26){
        target.hit=.36;hits++;shot=null;play('hit');break;
      }
    }
    if(shot&&shot.x>shot.limit)shot=null;
  }
  if(fired){
    const [x,y]=rig&&$('renderer').value==='rig'?rigPoint(rig,visual,'muzzle'):[195,139];
    const origin=player.x+(x-128)*138/256;
    shot={x:origin,y:player.y+(y-228)*138/256,lane:player.y,limit:origin+weapon.reach};
  }
  for(const target of targets)target.hit=Math.max(0,target.hit-dt);
}
function actorFrame(image,row,col,x,y,height){
  const w=image.width/4,h=image.height/4;
  ctx.drawImage(image,col*w,row*h,w,h,x-height/2,y-height*.89,height,height);
}
function legacyHero(a,x,y){
  const kind=a.aiming?'attack':a.moving?'walk':'idle';
  const clip=legacy.clip('bow',kind,1);
  const progress=a.aiming?attackProgress(clip,a.attack,weapon.windup,weapon.end):a.walk*.65/clip.duration;
  paintLight(ctx,scratch,legacy,legacyArt,sampleClip(clip,progress,kind==='walk'),x,y,138);
}
function resize(){
  const width=canvas.clientWidth,height=canvas.clientHeight;
  renderScale=Math.min(devicePixelRatio||1,$('low').checked?.82:1.35,1920/width,1080/height);
  const w=Math.max(1,Math.round(width*renderScale)),h=Math.max(1,Math.round(height*renderScale));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
}
new ResizeObserver(resize).observe(canvas);
$('low').onchange=resize;
function draw(){
  const width=canvas.width/renderScale,height=canvas.height/renderScale;
  const count=Number($('actors').value),markers=$('markers').checked,articulated=$('renderer').value==='rig';
  const zoom=Math.max(width/1150,height/650,.64)*Number($('scale').value);
  camera.w=width/zoom;camera.h=height/zoom;
  camera.x=clamp(player.x-camera.w*.43,0,Math.max(0,world.width-camera.w));
  camera.y=clamp(player.y-camera.h*.55,0,Math.max(0,world.height-camera.h));
  const z=zoom*renderScale;
  ctx.setTransform(z,0,0,z,-camera.x*z,-camera.y*z);
  terrain(ctx,camera,$('low').checked);
  for(const target of targets){
    if(target.x<camera.x-100||target.x>camera.x+camera.w+100)continue;
    actorFrame(enemyArt,target.hit>0?3:0,3,target.x+10*target.hit/.36,target.y,131);
    if(target.hit>0){
      ctx.globalAlpha=Math.min(1,target.hit*5);
      const w=fxArt.width/4,h=fxArt.height/2;
      ctx.drawImage(fxArt,w,h,w,h,target.x-34,target.y-104,76,76);
      ctx.globalAlpha=1;
    }
  }
  const paint=(a,v,x,y)=>articulated?paintArbalist(ctx,rig,v,x,y,{markers}):legacyHero(a,x,y);
  for(let i=1;i<count;i++){
    const separation=Math.min(108,camera.w*.24);
    const x=player.x+((i-1)%3-1)*separation;
    const y=player.y-46-Math.floor((i-1)/3)*66;
    const demo={x:x+Math.sin(clock*2)*14,y,now:clock,walk:clock+i*.38,
      moving:true,aiming:player.aiming,attack:player.attack,windup:weapon.windup,end:weapon.end};
    if(articulated)sampleArbalist(rig,actors[i],demo,config);
    paint(demo,actors[i],demo.x,y);
  }
  paint(player,actors[0],player.x,player.y);
  if(shot)ctx.drawImage(boltArt,shot.x,shot.y-4,52,8);
}
function loop(ts){
  const ms=last?ts-last:0;last=ts;
  if(!document.hidden){
    const dt=Math.min(.1,ms/1000);clock+=dt;update(dt);draw();
    if(ms>0&&ms<500){fpsTime+=ms;fpsCount++;}
    if(fpsTime>=500){$('fps').value=Math.round(1000*fpsCount/fpsTime)+' FPS · '+(fpsTime/fpsCount).toFixed(1)+' ms';fpsTime=fpsCount=0;}
  }
  requestAnimationFrame(loop);
}
try{
  let overview,bow,motion,blade;
  [rig,overview,bow,motion,blade,boltArt,enemyArt,fxArt]=await Promise.all([
    loadArbalist().catch(()=>null),...['terrain-overview','draegath-motion','draegath-action','draegath-sword','crossbow-bolt','horde-stalker','effects']
      .map(name=>loadImage('./assets/'+name+'.webp'))
  ]);
  legacyArt={bow,motion,blade};actors=Array.from({length:8},()=>rig&&createRigVisual(rig));
  if(!rig){$('renderer').value='legacy';$('renderer').disabled=true;}
  terrain=terrainRenderer(overview);
  $('shoot').disabled=false;resize();show(rig?'Watch line ready':'Rig unavailable · Shipped sprites');requestAnimationFrame(loop);
}catch(error){
  show('Practice field could not load. Reload to retry.');console.error(error);
}
