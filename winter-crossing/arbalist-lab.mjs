import {loadArbalist,createRigVisual,sampleArbalist,paintArbalist,paintArbalistCrowd,muzzleOffset,castHandOffset,arbalistHeight,arbalistWalkSpeed,arbalistRunSpeed,arbalistCrouchSpeed,arbalistGuardSpeed,headings,motionSettings,savedMotion,motionKey} from './arbalist-rig.mjs?v=11';
import {createIceDrift} from './ice-drift.mjs?v=1';
import {clamp,loadImage,terrainRenderer,world} from './terrain.mjs?v=9';
import {createLightPlayer,sampleClip,attackProgress,makeLightScratch,paintLight} from './light-sprites.mjs?v=11';
import {castTiming,crossbowBash,crossesContact,inArc} from './combat.mjs?v=7';
import {weapons} from './progression.mjs?v=9';
import {createSoundscape} from './audio.mjs?v=7';

const $=id=>document.getElementById(id),canvas=$('field'),ctx=canvas.getContext('2d',{alpha:false});
const keys=new Set(),pointers=new Map(),weapon=weapons.crossbow;
const player={x:465,y:529,vx:0,vy:0,walk:0,attack:0,aiming:false,heading:1,crouch:false,guard:false,action:null};
const targetPositions=[[678,529],[945,529],[1210,529],[465,701],[465,435],[310,529],[945,701]];
const targets=targetPositions.map(([x,y])=>({x,y,hit:0}));
const routePoints=[[528,563],[618,563],[657,524],[657,456],[618,417],[529,417],[490,456],[490,525],[528,563]];
const camera={x:0,y:0,w:0,h:0};
const snow=createIceDrift();
const tuning=[...document.querySelectorAll('.tuning input')];
const scratch=makeLightScratch(),legacy=createLightPlayer(null),sound=createSoundscape();
let config=savedMotion(),rig,legacyArt,actors,terrain,boltArt,enemyArt,fxArt,reference,referenceLoad,lunge;
let clock=0,last=0,fpsTime=0,fpsCount=0,queued=null,shot=null,hits=0,renderScale=1,route=0,routeButton,lungeRequest=0;
let guardToggle=false,guardMouse=false,spellFlash=0,spellX=0,spellY=0;
const show=text=>{$('status').textContent=text;};
const usingRig=()=>rig&&$('renderer').value!=='legacy';
const usingReference=()=>$('renderer').value==='reference'?reference:null;
function smooth(t){t=clamp(t,0,1);return t*t*(3-2*t);}
function clipSample(rows,phase,channel){
  const frame=phase*(rows.length-1),i=Math.floor(frame);
  const a=rows[i][channel],b=(rows[i+1]??rows[i])[channel];
  return a+(b-a)*(frame-i);
}
function validMotion(rows,frames,channels){
  return Array.isArray(rows)&&rows.length===frames&&rows.every(row=>
    Array.isArray(row)&&row.length===channels&&row.every(Number.isFinite));
}
function loadReference(){
  referenceLoad??=fetch(new URL('./assets/arbalist-rig/motion-reference.json?v=2',import.meta.url))
    .then(response=>{
      if(!response.ok)throw Error('Motion file unavailable');
      return response.json();
    }).then(data=>{
      if(data?.version!==2||!validMotion(data.human,32,9)||!validMotion(data.axial,32,10)||
        !validMotion(data.stalker,33,2)||data.frontOrder?.join(',')!=='1,0')throw Error('Unexpected motion data');
      reference=data;
      return data;
    }).catch(error=>{referenceLoad=null;throw error;});
  return referenceLoad;
}
$('renderer').onchange=async()=>{
  if($('renderer').value!=='reference'){
    $('motion-note').textContent='Walk route follows the same path in each animation mode.';
    return;
  }
  $('motion-note').textContent='Loading the authored clips…';
  try{
    await loadReference();
    if($('renderer').value==='reference')$('motion-note').textContent='The authored motion plays in all four walking directions and blends into the rig’s run.';
  }catch{
    if($('renderer').value==='reference'){
      $('renderer').value='rig';
      $('motion-note').textContent='Motion file unavailable. Select the authored trial again to retry.';
    }
  }
};
async function previewLunge(authored){
  const request=++lungeRequest;
  let track;
  if(authored){
    try{track=(await loadReference()).stalker;}
    catch{if(request===lungeRequest)show('Authored lunge unavailable. Try again.');return;}
    if(request!==lungeRequest)return;
  }
  const direction=headings[player.heading][0];
  const distance=t=>Math.abs(t.x-player.x)+3.2*Math.abs(t.y-player.y)+((t.x-player.x)*direction<0?160:0);
  const target=targets.reduce((nearest,t)=>distance(t)<distance(nearest)?t:nearest);
  lunge={target,start:clock,facing:player.x<target.x?-1:1,track};
  show(authored?'Authored stalker lunge':'Original stalker lunge');
}
$('stalker-lunge').onclick=()=>previewLunge(false);
$('stalker-authored-lunge').onclick=()=>previewLunge(true);
function stopRoute(){
  if(!route)return;
  route=0;
  routeButton.textContent=routeButton===$('run-route')?'Run route':'Walk route';
  routeButton.setAttribute('aria-pressed','false');
}
function startRoute(button){
  if(route&&routeButton===button){stopRoute();return;}
  releaseInput();
  const [x,y]=routePoints[0];
  Object.assign(player,{x,y,vx:0,vy:0,walk:0,heading:1});
  if(rig)actors[0]=createRigVisual(rig);
  route=1;routeButton=button;
  button.textContent='Stop route';
  button.setAttribute('aria-pressed','true');
}
for(const id of ['walk-route','run-route'])$(id).onclick=()=>startRoute($(id));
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
const sprints=code=>code==='ShiftLeft'||code==='ShiftRight';
function play(name){if($('audio').checked)sound.play(name);}
$('audio').onchange=()=>{if($('audio').checked)sound.start();};
function toggleCrouch(){player.crouch=!player.crouch;$('crouch').setAttribute('aria-pressed',String(player.crouch));}
function startAction(kind){
  if(!actors||player.aiming||player.action||guardToggle||guardMouse||held('guard'))return;
  stopRoute();queued=kind;
}
function fire(){startAction('bolt');}
const commands={ControlLeft:toggleCrouch,ControlRight:toggleCrouch,Space:fire,KeyJ:fire,KeyF:()=>startAction('bash'),KeyQ:()=>startAction('cast')};
window.addEventListener('keydown',event=>{
  const movement=moves[event.code]||sprints(event.code);
  const command=commands[event.code];
  if(!movement&&!command)return;
  if(event.target.closest?.('input')||
    (!event.code.startsWith('Key')&&event.target.closest?.('select'))||
    (!movement&&event.target.closest?.('button,summary,a')))return;
  event.preventDefault();
  if(movement){stopRoute();keys.add(event.code);}
  else if(!event.repeat)command();
});
window.addEventListener('keyup',event=>keys.delete(event.code));
function releaseInput(){keys.clear();pointers.clear();queued=null;guardMouse=false;stopRoute();}
window.addEventListener('blur',releaseInput);
document.addEventListener('visibilitychange',()=>{if(document.hidden)releaseInput();});
for(const button of document.querySelectorAll('[data-move]')){
  button.addEventListener('pointerdown',event=>{
    stopRoute();button.setPointerCapture(event.pointerId);pointers.set(event.pointerId,button.dataset.move);
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(type,event=>pointers.delete(event.pointerId));
}
$('shoot').addEventListener('click',fire);
$('crouch').addEventListener('click',toggleCrouch);
$('guard').addEventListener('click',()=>{guardToggle=!guardToggle;$('guard').setAttribute('aria-pressed',String(guardToggle));});
for(const kind of ['bash','cast'])$(kind).addEventListener('click',()=>startAction(kind));
canvas.addEventListener('contextmenu',event=>event.preventDefault());
canvas.addEventListener('pointerdown',event=>{
  if(event.button===0)fire();
  if(event.button===2){event.preventDefault();guardMouse=true;}
});
window.addEventListener('pointerup',event=>{if(event.button===2)guardMouse=false;});
window.addEventListener('pointercancel',()=>{guardMouse=false;});
function held(dir){
  for(const key of keys)if((sprints(key)?'sprint':moves[key])===dir)return true;
  for(const value of pointers.values())if(value===dir)return true;
  return false;
}
function routeInput(){
  const [x,y]=routePoints[route];
  let dx=x-player.x,dy=y-player.y,distance=Math.hypot(dx,dy);
  if(distance<4){
    if(route===routePoints.length-1){stopRoute();return [0,0];}
    route++;
    const next=routePoints[route];
    dx=next[0]-player.x;dy=next[1]-player.y;distance=Math.hypot(dx,dy);
  }
  const scale=Math.max(routeButton===$('run-route')?22:10,distance);
  return [dx/scale,dy/scale];
}
function update(dt){
  if(queued){
    player.aiming=queued==='bolt';player.action=player.aiming?null:queued;
    player.attack=0;show({bolt:'Taking aim',bash:'Crossbow bash',cast:'Shadow-woven Veil'}[queued]);queued=null;
  }
  spellFlash=Math.max(0,spellFlash-dt);
  const timing=player.action==='bash'?crossbowBash:player.action==='cast'?castTiming:weapon;
  let fired=false,cast=false;
  if(player.aiming||player.action){
    const before=player.attack;player.attack+=dt;
    if(crossesContact(before,player.attack,timing.windup)){
      if(player.aiming){fired=true;play('strike');show('Bolt away');}
      if(player.action==='bash'){
        const [dx,dy]=headings[player.heading];
        for(const target of targets)if(inArc({...player,dx,dy},target,crossbowBash.reach,.55)){target.hit=.36;hits++;play('hit');}
        play('strike');
      }
      if(player.action==='cast'){cast=true;play('spell');}
    }
    if(player.attack>=timing.end){
      player.aiming=false;player.action=null;show(hits?hits+' target '+(hits===1?'hit':'hits'):'Watch line ready');
    }
  }
  let dx=Number(held('right'))-Number(held('left')),dy=Number(held('down'))-Number(held('up'));
  if(route)[dx,dy]=routeInput();
  const mag=Math.hypot(dx,dy);
  if(mag>1){dx/=mag;dy/=mag;}
  const acting=player.aiming||player.action;
  player.guard=!acting&&(guardToggle||guardMouse||held('guard'));
  if(mag&&!acting)player.heading=Math.abs(dx)>Math.abs(dy)?dx>0?1:3:dy>0?0:2;
  player.sprint=mag>0&&!acting&&!player.guard&&(route?routeButton===$('run-route'):held('sprint'));
  if(player.sprint&&player.crouch)toggleCrouch();
  const response=1-Math.exp(-21*dt);
  const pace=player.guard?arbalistGuardSpeed:player.sprint?arbalistRunSpeed:
    player.crouch?arbalistCrouchSpeed:arbalistWalkSpeed(player.heading,config);
  player.vx+=(dx*pace-player.vx)*response;player.vy+=(dy*pace-player.vy)*response;
  if(acting){player.vx=0;player.vy=0;}
  const oldX=player.x,oldY=player.y;
  player.x=clamp(player.x+player.vx*dt,310,1404);
  player.y=clamp(player.y+player.vy*dt,386,746);
  player.walk+=Math.hypot(player.x-oldX,player.y-oldY)/116;
  player.moving=Math.hypot(player.x-oldX,player.y-oldY)>dt*6;
  const visual=actors[0];
  if(usingRig())sampleArbalist(rig,visual,{...player,now:clock,windup:timing.windup,end:timing.end,
    motionReference:usingReference()},config);
  if(cast){
    const [x,y]=usingRig()?castHandOffset(rig,visual):[0,-42];
    spellFlash=.64;spellX=player.x+x;spellY=player.y+y;
  }
  if(lunge&&clock-lunge.start>1.13)lunge=null;
  if(shot){
    const step=Math.min(shot.left,600*dt);
    let nearest=null,best=Infinity;
    for(const target of targets){
      const dx=target.x-shot.x,dy=target.y-shot.y;
      const along=dx*shot.dx+dy*shot.dy,across=dx*shot.dy-dy*shot.dx;
      if(along>=-10&&along<=step+22&&Math.abs(across)<26&&along<best){
        nearest=target;best=along;
      }
    }
    if(nearest){nearest.hit=.36;hits++;shot=null;play('hit');}
    else{
      shot.x+=shot.dx*step;shot.y+=shot.dy*step;shot.left-=step;
      if(shot.left<=0)shot=null;
    }
  }
  if(fired){
    const [dx,dy]=headings[player.heading];
    const [muzzleX,muzzleY]=usingRig()?muzzleOffset(rig,visual):[dx*36,dy*30-62];
    shot={x:player.x+dx*32,y:player.y+dy*32,dx,dy,left:weapon.reach,
      offsetX:muzzleX-dx*32,offsetY:muzzleY-dy*32};
  }
  for(const target of targets)target.hit=Math.max(0,target.hit-dt);
}
function actorFrame(image,row,col,x,y,height,flip,tilt=0){
  const w=image.width/4,h=image.height/4;
  ctx.save();ctx.translate(x,y);if(flip)ctx.scale(-1,1);
  ctx.translate(0,-height*.32);ctx.rotate(-tilt);ctx.translate(0,height*.32);
  ctx.drawImage(image,col*w,row*h,w,h,-height/2,-height*.89,height,height);ctx.restore();
}
function paintStalker(target){
  const attacking=lunge?.target===target&&!target.hit;
  const flip=attacking?lunge.facing>0:player.x>target.x;
  if(attacking){
    const age=clock-lunge.start,t=clamp(age/.94,0,1),track=lunge.track;
    const strike=track ? .56 : .38,travel=track?smooth((t-.32)/.42):smooth((t-.18)/.33);
    const retreat=1-smooth((age-.83)/.30);
    const x=target.x+lunge.facing*54*travel*retreat;
    const row=age<.94?1:0;
    const col=row?(t<strike-.12?0:t<strike?1:t<strike+.13?2:3):0;
    const lift=track?clipSample(track,t,0)*65:Math.sin(Math.PI*t)*5;
    const lean=track?clipSample(track,t,1)*.62:0;
    actorFrame(enemyArt,row,col,x,target.y-lift,151,flip,lean);
  }else{
    const row=target.hit>0?2:0,col=target.hit>0?target.hit>.19?1:2:0;
    actorFrame(enemyArt,row,col,target.x+(flip?-1:1)*10*target.hit/.36,target.y,151,flip);
  }
}
function legacyHero(a,x,y){
  const kind=a.aiming||a.action==='bash'?'attack':a.action==='cast'?'cast':a.guard?(a.moving?'guardWalk':'guard'):
    a.crouch?(a.moving?'sneak':'crouch'):a.moving?(a.sprint?'sprint':'walk'):'idle';
  const clip=legacy.clip('bow',kind,a.heading);
  const timing=a.action==='bash'?crossbowBash:weapon;
  const progress=kind==='attack'?attackProgress(clip,a.attack,timing.windup,timing.end):kind==='cast'?a.attack/castTiming.end:a.walk*.65/clip.duration;
  paintLight(ctx,scratch,legacy,legacyArt,sampleClip(clip,progress,['walk','sprint','guardWalk','sneak'].includes(kind)),x,y,arbalistHeight);
}
function resize(){
  const width=canvas.clientWidth,height=canvas.clientHeight;
  renderScale=Math.min(devicePixelRatio||1,$('low').checked?.82:1.35,1920/width,1080/height);
  const w=Math.max(1,Math.round(width*renderScale)),h=Math.max(1,Math.round(height*renderScale));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
}
new ResizeObserver(resize).observe(canvas);
$('low').onchange=resize;
function paintBolt(){
  ctx.save();
  ctx.translate(shot.x+shot.offsetX,shot.y+shot.offsetY);
  ctx.rotate(Math.atan2(shot.dy,shot.dx));
  ctx.drawImage(boltArt,0,-4,48,8);
  ctx.restore();
}
function draw(){
  const width=canvas.width/renderScale,height=canvas.height/renderScale;
  const count=Number($('actors').value),markers=$('markers').checked,articulated=usingRig(),motionReference=usingReference();
  const zoom=Math.max(width/1150,height/650,.64)*Number($('scale').value);
  camera.w=width/zoom;camera.h=height/zoom;
  camera.x=clamp(player.x-camera.w*.43,0,Math.max(0,world.width-camera.w));
  camera.y=clamp(player.y-camera.h*.55,0,Math.max(0,world.height-camera.h));
  const z=zoom*renderScale;
  ctx.setTransform(z,0,0,z,-camera.x*z,-camera.y*z);
  const low=$('low').checked;
  terrain(ctx,camera,low);
  if(shot?.dy<0)paintBolt();
  for(const target of targets){
    if(target.x<camera.x-100||target.x>camera.x+camera.w+100||target.y<camera.y-25||target.y>camera.y+camera.h+145)continue;
    paintStalker(target);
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
    const heading=player.sprint?player.heading:i%4;
    const [dx,dy]=headings[heading],pace=player.sprint?0:Math.sin(clock*2+i)*19;
    const demo={x:x+dx*pace,y:y+dy*pace,heading,now:clock,walk:clock+i*.38,motionReference,
      moving:true,sprint:player.sprint,aiming:player.aiming,attack:player.attack,windup:weapon.windup,end:weapon.end};
    if(articulated)sampleArbalist(rig,actors[i],demo,config);
    if(articulated&&low&&!markers)paintArbalistCrowd(ctx,rig,actors[i],demo.x,demo.y,clock);
    else paint(demo,actors[i],demo.x,demo.y);
  }
  paint(player,actors[0],player.x,player.y);
  if(spellFlash){
    const w=fxArt.width/4,h=fxArt.height/2,size=53+(1-spellFlash/.64)*105;
    ctx.globalAlpha=Math.min(1,spellFlash*3);
    ctx.drawImage(fxArt,w*2,0,w,h,spellX-size*.5,spellY-size*.5,size,size);
    ctx.globalAlpha=1;
  }
  if(shot&&shot.dy>=0)paintBolt();
  if($('snow').checked)snow(ctx,camera,clock,low);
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
  for(const id of ['shoot','sprint','guard-touch','crouch','guard','bash','cast','stalker-lunge','stalker-authored-lunge','walk-route','run-route'])$(id).disabled=false;
  resize();show(rig?'Watch line ready':'Rig unavailable · Shipped sprites');requestAnimationFrame(loop);
}catch(error){
  show('Practice field could not load. Reload to retry.');console.error(error);
}
