import {loadImage} from './terrain.mjs?v=9';
import {weapons} from './progression.mjs?v=9';
import {
  spriteKey,sheets,directions,modes,poseDefaults,poseId,clipId,defaultClip,readProfile,
  publishedProfile,localProfile,createLightPlayer,sampleClip,attackProgress,makeLightScratch,paintCell,paintLight
} from './light-sprites.mjs?v=11';

const $=id=>document.getElementById(id);
const canvas=$('stage'),ctx=canvas.getContext('2d'),scratch=makeLightScratch();
const art={},undo=[],redo=[],options=[];
const groundX=340,groundY=342;
let rig=createLightPlayer(null),library=createLightPlayer(null),ice;
let selected=0,progress=0,start=0,playing=false,drag=null;
let pinned=false,animateId=0;
const say=text=>$('notice').textContent=text;
const weapon=()=>$('weapon').value;
const mode=()=>$('motion').value;
const direction=()=>Number($('facing').value);
const key=()=>clipId(weapon(),mode(),direction());
const clip=()=>rig.clip(weapon(),mode(),direction());
const pose=()=>clip().frames[selected].id;
const attack=()=>weapons[weapon()==='bow'?'crossbow':'sword'];
const oneShot=()=>['attack','dodge','cast'].includes(mode());
const knob={
  x:['X offset',-80,80,1],y:['Y offset',-80,80,1],scale:['Scale (%)',60,150,1],angle:['Rotation (°)',-25,25,1],
  left:['Left',0,110,1],right:['Right',0,110,1],top:['Top',0,110,1],bottom:['Bottom',0,110,1]
};
const title={blade:'Sword',bow:'Crossbow',motion:'Leather movement'};
const rows={blade:['Idle','Step A','Step B','Swing'],bow:['Idle','Step A','Step B','Fire'],motion:['Crouch A','Crouch B','Sprint','Guard']};
const frameTitle=id=>options.find(option=>option.value===id)?.text??id;
for(const [sheet,label] of Object.entries(title))for(let row=0;row<4;row++)for(let d=0;d<4;d++){
  options.push({value:poseId(sheet,row,d),text:label+' · '+rows[sheet][row]+' · '+directions[d]});
}
for(const id of ['source','reference'])for(const {value,text} of options)$(id).add(new Option(text,value));
for(const [id,label] of Object.entries(modes))$('motion').add(new Option(label,id));
for(const [d,label] of directions.entries())$('facing').add(new Option(label,d));
for(const [id,[label,min,max,step]] of Object.entries(knob)){
  const field=document.createElement('label'),input=document.createElement('input');
  field.textContent=label;input.type='number';input.id=id;input.min=min;input.max=max;input.step=step;
  field.append(input);$(['x','y','scale','angle'].includes(id)?'alignment':'crop').append(field);
  input.addEventListener('change',()=>{if(input.value!=='')editPose({[id]:Number(input.value)});});
}

function adjust(next,previous=rig.profile){
  undo.push(previous);if(undo.length>24)undo.shift();
  redo.length=0;rig=createLightPlayer(next);
}
function editPose(values){
  const profile=structuredClone(rig.profile),id=pose();
  profile.poses[id]={...profile.poses[id],...values};
  adjust(profile);sync();
}
function editClip(change){
  const profile=structuredClone(rig.profile);
  const sequence=profile.clips[key()]??defaultClip(weapon(),mode(),direction());
  change(sequence);profile.clips[key()]=sequence;
  adjust(profile);sync();
}
function seekFrame(){
  const sequence=clip();
  const before=sequence.frames.slice(0,selected).reduce((total,frame)=>total+frame.hold,0);
  if(mode()==='attack'){
    const weapon=attack();
    const at=before<=sequence.contact?weapon.windup*before/sequence.contact:
      weapon.windup+(weapon.end-weapon.windup)*(before-sequence.contact)/(sequence.total-sequence.contact);
    progress=at/weapon.end;
  }else progress=before/sequence.total;
}
function stop(next=progress){
  playing=false;progress=next;cancelAnimationFrame(animateId);animateId=0;
  $('play').textContent='Play';$('play').setAttribute('aria-pressed','false');
}
function sample(){
  const sequence=clip(),model=attack();
  const time=mode()==='attack'?attackProgress(sequence,progress*model.end,model.windup,model.end):progress;
  return sampleClip(sequence,time,!oneShot());
}
function render(showClip=false){
  if(!art.blade)return;
  const height=Number($('zoom').value);
  const split=$('split').checked,actorX=split?510:groundX,referenceX=split?170:groundX;
  ctx.fillStyle='#091724';ctx.fillRect(0,0,canvas.width,canvas.height);
  if($('ice').checked&&ice)ctx.drawImage(ice,420,330,680,416,0,0,680,416);
  ctx.strokeStyle='#5684a13a';ctx.lineWidth=1;ctx.beginPath();
  const scale=height/256,step=32*scale;
  for(let x=actorX%step;x<canvas.width;x+=step){ctx.moveTo(x,0);ctx.lineTo(x,canvas.height);}
  for(let y=groundY%step;y<canvas.height;y+=step){ctx.moveTo(0,y);ctx.lineTo(canvas.width,y);}
  ctx.stroke();
  ctx.strokeStyle='#d6b67d99';ctx.beginPath();
  ctx.moveTo(0,groundY+.5);ctx.lineTo(canvas.width,groundY+.5);
  ctx.moveTo(actorX+.5,22);ctx.lineTo(actorX+.5,canvas.height);ctx.stroke();
  if(split||$('ghost').checked){
    ctx.save();ctx.translate(referenceX,groundY);ctx.scale(scale,scale);
    paintCell(ctx,library,art,$('reference').value,split?1:.38);ctx.restore();
  }
  if(split){
    ctx.fillStyle='#d7b67d';ctx.font='15px system-ui';ctx.textAlign='center';
    ctx.fillText('Reference',referenceX,56);ctx.fillText('Edited',actorX,56);
    ctx.strokeStyle='#e5bd7b55';ctx.beginPath();ctx.moveTo(groundX,58);ctx.lineTo(groundX,canvas.height);ctx.stroke();
  }
  const frame=playing||showClip?sample():{first:pose(),second:pose(),amount:0,index:selected};
  paintLight(ctx,scratch,rig,art,frame,actorX,groundY,height);
  ctx.strokeStyle='#ffdfa4';ctx.strokeRect(actorX-3.5,groundY-3.5,7,7);
  $('stage-label').textContent=modes[mode()]+' · '+directions[direction()]+' · '+(frame.index+1)+' / '+clip().frames.length;
  $('scrub').value=Math.round(progress*1000);
}
function renderFrames(){
  const list=$('frames');list.replaceChildren();
  clip().frames.forEach((frame,index)=>{
    const button=document.createElement('button'),thumbnail=document.createElement('canvas'),label=document.createElement('span');
    thumbnail.width=112;thumbnail.height=120;
    const view=thumbnail.getContext('2d');view.translate(56,106);view.scale(.42,.42);
    paintCell(view,rig,art,frame.id);
    label.textContent=mode()==='attack'?['Ready','Wind-up','Contact','Recover'][index]:String(index+1);
    button.setAttribute('aria-label',label.textContent+' · '+frameTitle(frame.id));
    button.setAttribute('aria-pressed',String(index===selected));
    button.append(thumbnail,label);
    button.onclick=()=>{stop();selected=index;sync();};
    list.append(button);
  });
}
function sync(){
  stop();
  const sequence=clip();
  selected=Math.min(selected,sequence.frames.length-1);seekFrame();
  const current=rig.profile.poses[pose()]??poseDefaults;
  $('source').value=pose();
  for(const id of Object.keys(knob))$(id).value=current[id];
  $('replacement').textContent=current.replacement?'Using replacement art.':'Using the original atlas cell.';
  $('hold').value=sequence.frames[selected].hold;
  $('duration').value=mode()==='attack'?attack().end:sequence.duration;
  $('duration').disabled=oneShot()||sequence.frames.length===1;
  $('blend').value=Math.round(sequence.blend*100);
  $('earlier').disabled=selected===0||mode()==='attack';
  $('later').disabled=selected===sequence.frames.length-1||mode()==='attack';
  $('add').disabled=sequence.frames.length>=12||mode()==='attack';
  $('remove').disabled=sequence.frames.length===1||mode()==='attack';
  $('undo').disabled=!undo.length;$('redo').disabled=!redo.length;
  $('timing-help').textContent=mode()==='attack'?'The Contact frame follows the game’s hit timing. Choose its artwork independently of the damage.':
    'Higher frame hold keeps a pose on screen longer. The blend controls how much of the hold transitions to the next pose.';
  renderFrames();render();
}
function animate(now){
  const duration=mode()==='attack'?attack().end:clip().duration;
  const phase=(now-start)/1000/duration;
  if(oneShot()&&phase>=1){stop(1);render(true);return;}
  progress=phase%1;
  render(true);animateId=requestAnimationFrame(animate);
}
function initControls(){
  for(const id of ['weapon','motion','facing'])$(id).onchange=()=>{
    selected=0;
    if(!pinned)$('reference').value=poseId(weapon(),0,direction());
    sync();
  };
  $('reference').onchange=()=>{pinned=true;render();};
  $('pin').onclick=()=>{pinned=true;$('reference').value=pose();$('ghost').checked=true;render();};
  for(const id of ['ghost','split','ice','zoom'])$(id).onchange=()=>render();
  $('play').onclick=()=>{
    if(playing){stop();render(true);return;}
    const duration=mode()==='attack'?attack().end:clip().duration;
    playing=true;start=performance.now()-(progress<1?progress:0)*duration*1000;
    $('play').textContent='Pause';$('play').setAttribute('aria-pressed','true');
    animateId=requestAnimationFrame(animate);
  };
  $('scrub').oninput=()=>{stop(Number($('scrub').value)/1000);render(true);};
  $('source').onchange=()=>editClip(sequence=>{sequence.frames[selected].id=$('source').value;});
  $('hold').onchange=()=>editClip(sequence=>{sequence.frames[selected].hold=Number($('hold').value);});
  $('duration').onchange=()=>editClip(sequence=>{sequence.duration=Number($('duration').value);});
  $('blend').onchange=()=>editClip(sequence=>{sequence.blend=Number($('blend').value)/100;});
  for(const [id,step] of [['earlier',-1],['later',1]])$(id).onclick=()=>editClip(sequence=>{
    const next=selected+step;
    [sequence.frames[selected],sequence.frames[next]]=[sequence.frames[next],sequence.frames[selected]];
    selected=next;
  });
  $('add').onclick=()=>editClip(sequence=>{sequence.frames.splice(selected+1,0,{...sequence.frames[selected]});selected++;});
  $('remove').onclick=()=>editClip(sequence=>{sequence.frames.splice(selected,1);});
  $('reset-clip').onclick=()=>{
    const next=structuredClone(rig.profile);delete next.clips[key()];selected=0;adjust(next);sync();
  };
  $('reset-pose').onclick=()=>{
    const next=structuredClone(rig.profile);delete next.poses[pose()];adjust(next);sync();
  };
  $('undo').onclick=()=>{redo.push(rig.profile);rig=createLightPlayer(undo.pop());sync();};
  $('redo').onclick=()=>{undo.push(rig.profile);rig=createLightPlayer(redo.pop());sync();};
}
canvas.addEventListener('pointerdown',event=>{
  if(playing||event.button!==0)return;
  const id=pose(),entry=rig.profile.poses[id]??poseDefaults;
  drag={pointer:event.pointerId,clientX:event.clientX,clientY:event.clientY,id,entry,previous:rig.profile};
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove',event=>{
  if(drag?.pointer!==event.pointerId)return;
  const factor=canvas.width/canvas.getBoundingClientRect().width*256/Number($('zoom').value);
  const value=(initial,delta)=>Math.max(-80,Math.min(80,Math.round(initial+delta*factor)));
  const x=value(drag.entry.x,event.clientX-drag.clientX),y=value(drag.entry.y,event.clientY-drag.clientY);
  if(x===Number($('x').value)&&y===Number($('y').value))return;
  if(!drag.moved){
    rig=createLightPlayer({...rig.profile,poses:{...rig.profile.poses,[drag.id]:{...drag.entry}}});
    drag.moved=true;
  }
  Object.assign(rig.profile.poses[drag.id],{x,y});
  $('x').value=x;$('y').value=y;render();
});
function finishDrag(event,cancelled=false){
  if(drag?.pointer!==event.pointerId)return;
  if(drag.moved){
    if(cancelled)rig=createLightPlayer(drag.previous);
    else adjust(rig.profile,drag.previous);
  }
  drag=null;sync();
}
canvas.addEventListener('pointerup',finishDrag);
canvas.addEventListener('pointercancel',event=>finishDrag(event,true));

$('import-profile').onclick=()=>$('profile-file').click();
$('profile-file').onchange=async()=>{
  const file=$('profile-file').files[0];$('profile-file').value='';
  if(!file)return;
  try{
    if(file.size>2200000)throw new Error('This file exceeds the 2.2 MB import limit.');
    const data=JSON.parse(await file.text());
    if(data?.version!==1||!data.clips||!data.poses)throw new Error('Choose a Sprite Workshop JSON export.');
    adjust(data);sync();say('Imported '+file.name+'.');
  }catch(error){say(error.message);}
};
$('export-profile').onclick=()=>{
  const blob=new Blob([JSON.stringify(readProfile(rig.profile),null,2)+'\n'],{type:'application/json'});
  const url=URL.createObjectURL(blob),link=document.createElement('a');
  link.href=url;link.download='light-sprites.json';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
  say('Exported light-sprites.json.');
};
$('replace').onclick=()=>$('image-file').click();
$('image-file').onchange=async()=>{
  const file=$('image-file').files[0];$('image-file').value='';
  if(!file)return;
  const id=pose();
  try{
    if(file.size>8000000||!['image/png','image/webp'].includes(file.type))throw new Error('Choose a transparent PNG or WebP under 8 MB.');
    const image=await createImageBitmap(file),tile=document.createElement('canvas');tile.width=tile.height=256;
    const scale=Math.min(1,256/image.width,228/image.height),w=image.width*scale,h=image.height*scale;
    tile.getContext('2d').drawImage(image,(256-w)/2,228-h,w,h);image.close();
    const replacement=tile.toDataURL('image/webp',.93);
    const next=structuredClone(rig.profile);next.poses[id]={...next.poses[id],replacement};
    if(!readProfile(next).poses[id]?.replacement)throw new Error('The profile has reached its replacement-art limit.');
    adjust(next);sync();
    rig.images.get(replacement)?.decode().then(()=>{renderFrames();render();}).catch(()=>{});
    say('Replacement loaded for '+frameTitle(id)+'.');
  }catch(error){say(error.message);}
};
$('preview-game').onclick=()=>{
  try{
    localStorage.setItem(spriteKey,JSON.stringify(readProfile(rig.profile)));
    say('Browser preview applied. Open Winter Crossing in this browser to play with these edits.');
  }catch{say('This browser could not store the preview. Export the JSON to keep your edits.');}
};
$('clear-preview').onclick=()=>{
  try{localStorage.removeItem(spriteKey);say('Browser preview cleared. Winter Crossing will use the shared build’s settings.');}
  catch{say('This browser could not clear the preview.');}
};

async function init(){
  try{
    const originals=await Promise.all(Object.entries(sheets).map(async([id,filename])=>[id,await loadImage('./assets/'+filename+'.webp')]));
    Object.assign(art,Object.fromEntries(originals));
    ice=await loadImage('./assets/terrain-overview.webp').catch(()=>null);
    let current=null;
    try{current=localProfile(localStorage);}catch{}
    rig=createLightPlayer(current??await publishedProfile());library=createLightPlayer(null);
    initControls();$('motion').value='walk';$('facing').value='1';$('reference').value=poseId('bow',0,1);
    $('workbench').inert=false;
    sync();say('Select a frame to adjust it, or play the full motion.');
    void Promise.allSettled([...rig.images.values()].map(image=>image.decode())).then(()=>{renderFrames();render();});
  }catch(error){say('Could not load the sprite artwork. Refresh to try again.');console.error(error);}
}
void init();
