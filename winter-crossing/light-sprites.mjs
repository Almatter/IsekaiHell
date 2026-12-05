export const spriteKey='winter-crossing.light-sprites.v1';
export const sheets={blade:'draegath-sword',bow:'draegath-motion',motion:'draegath-action'};
export const directions=['South','East','North','West'];
export const modes={idle:'Idle',walk:'Walk',sprint:'Sprint',crouch:'Crouch',sneak:'Crouch walk',guard:'Guard',guardWalk:'Guard walk',dodge:'Dodge',cast:'Cast',attack:'Attack'};
export const poseDefaults={x:0,y:0,scale:100,angle:0,left:0,right:0,top:0,bottom:0,replacement:''};
const size=256,baseline=228;
export const poseId=(sheet,row,direction)=>sheet+':'+row+':'+direction;
export const clipId=(weapon,mode,direction)=>weapon+':'+mode+':'+direction;
export const validPose=id=>typeof id==='string'&&/^(blade|bow|motion):[0-3]:[0-3]$/.test(id);
const bounded=(value,min,max,fallback)=>Number.isFinite(value)?Math.max(min,Math.min(max,value)):fallback;

export function defaultClip(weapon,mode,direction){
  const p=row=>poseId(weapon,row,direction),m=row=>poseId('motion',row,direction);
  const frames={
    idle:[p(0)],walk:weapon==='bow'?[p(1),p(2)]:[p(1),p(0),p(2),p(0)],
    sprint:weapon==='bow'?[p(1),p(2)]:[m(2),m(1),m(2),m(0)],
    crouch:[m(0)],sneak:[m(0),m(1)],guard:[m(3)],guardWalk:[m(3),m(1)],
    dodge:[m(0),m(2),m(1)],cast:[m(3)],attack:[p(0),weapon==='bow'?p(1):m(3),p(3),p(0)]
  };
  return {
    frames:frames[mode].map(id=>({id,hold:1})),
    duration:({sprint:.52,sneak:.82,guardWalk:.86,dodge:.36,cast:.51,attack:.72})[mode]??.65,
    blend:weapon==='bow'&&['walk','sprint'].includes(mode)?.58:.42
  };
}

export function readProfile(raw){
  const result={version:1,poses:{},clips:{}};
  if(raw?.version!==1)return result;
  let replacementBytes=0;
  for(const [id,value] of Object.entries(raw.poses??{})){
    if(!validPose(id)||!value||typeof value!=='object')continue;
    const pose={};
    for(const key of ['x','y'])pose[key]=bounded(value[key],-80,80,0);
    pose.scale=bounded(value.scale,60,150,100);
    pose.angle=bounded(value.angle,-25,25,0);
    for(const key of ['left','right','top','bottom'])pose[key]=bounded(value[key],0,110,0);
    const image=value.replacement;
    if(typeof image==='string'&&image.length<=180000&&replacementBytes+image.length<=1600000&&/^data:image\/(webp|png);base64,[A-Za-z0-9+/=]+$/.test(image)){
      pose.replacement=image;replacementBytes+=image.length;
    }
    if(Object.entries(pose).some(([key,entry])=>entry!==poseDefaults[key]))result.poses[id]=pose;
  }
  for(const [id,value] of Object.entries(raw.clips??{})){
    const [weapon,mode,d]=id.split(':');
    if(!['blade','bow'].includes(weapon)||!Object.hasOwn(modes,mode)||!['0','1','2','3'].includes(d)||id!==clipId(weapon,mode,d))continue;
    if(!Array.isArray(value?.frames)||!value.frames.length||value.frames.length>12||(mode==='attack'&&value.frames.length!==4))continue;
    if(!value.frames.every(frame=>validPose(frame?.id)))continue;
    const defaults=defaultClip(weapon,mode,Number(d));
    result.clips[id]={
      duration:bounded(value.duration,.15,3,defaults.duration),blend:bounded(value.blend,0,1,defaults.blend),
      frames:value.frames.map(frame=>({id:frame.id,hold:bounded(frame.hold,.2,4,1)}))
    };
  }
  return result;
}
export async function publishedProfile(){
  try{
    const response=await fetch(new URL('./light-sprites.json?v=11',import.meta.url));
    return readProfile(response.ok?await response.json():null);
  }catch{return readProfile(null);}
}
export function localProfile(storage){
  try{
    const value=JSON.parse(storage?.getItem(spriteKey)??'null');
    return value?.version===1?readProfile(value):null;
  }catch{return null;}
}
export function createLightPlayer(overrides){
  const profile=readProfile(overrides),clips=new Map(),images=new Map(),bounds=new Map();
  for(const [id,pose] of Object.entries(profile.poses)){
    if(pose.replacement&&!images.has(pose.replacement)){
      const image=new Image();image.src=pose.replacement;
      images.set(pose.replacement,image);
    }
    const angle=pose.angle*Math.PI/180,scale=pose.scale/100;
    const corners=[-size/2+pose.left,size/2-pose.right].flatMap(x=>[-baseline+pose.top,size-baseline-pose.bottom].map(y=>[
      pose.x+scale*(x*Math.cos(angle)-y*Math.sin(angle)),
      pose.y+scale*(x*Math.sin(angle)+y*Math.cos(angle))
    ]));
    const xs=corners.map(([x])=>x),ys=corners.map(([,y])=>y);
    bounds.set(id,[Math.floor(Math.min(...xs)),Math.floor(Math.min(...ys)),Math.ceil(Math.max(...xs)),Math.ceil(Math.max(...ys))]);
  }
  return {profile,images,bounds,clip(weapon,mode,direction){
    const key=clipId(weapon,mode,direction);
    if(!clips.has(key)){
      const clip=profile.clips[key]??defaultClip(weapon,mode,direction);
      const weights=clip.frames.map(frame=>frame.hold);
      clips.set(key,{...clip,total:weights.reduce((a,b)=>a+b,0),contact:weights[0]+(weights[1]??0)});
    }
    return clips.get(key);
  }};
}
export function sampleClip(clip,progress,loop=true){
  let remaining=(loop?((progress%1)+1)%1:Math.max(0,Math.min(1,progress)))*clip.total;
  let i=0;
  while(i<clip.frames.length-1&&remaining>=clip.frames[i].hold)remaining-=clip.frames[i++].hold;
  const first=clip.frames[i],second=clip.frames[i+1]??(loop?clip.frames[0]:first);
  const amount=clip.blend&&first.id!==second.id?Math.max(0,Math.min(1,(remaining/first.hold-1+clip.blend)/clip.blend)):0;
  return {first:first.id,second:second.id,amount,index:i};
}
export function attackProgress(clip,t,contact,end){
  const point=clip.contact/clip.total;
  return t<contact?t/contact*point:point+(1-point)*(t-contact)/(end-contact);
}
export function paintCell(ctx,rig,art,id,alpha=1){
  const [sheet,row,direction]=id.split(':');
  const pose=rig.profile.poses[id]??poseDefaults;
  const replacement=rig.images.get(pose.replacement);
  const ready=replacement?.complete&&replacement.naturalWidth;
  const image=ready?replacement:art[sheet];
  if(!image)return;
  const w=image.width/(ready?1:4),h=image.height/(ready?1:4);
  const width=size-pose.left-pose.right,height=size-pose.top-pose.bottom;
  ctx.save();ctx.globalAlpha*=alpha;
  ctx.translate(pose.x,pose.y);ctx.rotate(pose.angle*Math.PI/180);ctx.scale(pose.scale/100,pose.scale/100);
  ctx.drawImage(image,(ready?0:Number(direction)*w)+pose.left/size*w,(ready?0:Number(row)*h)+pose.top/size*h,
    width/size*w,height/size*h,pose.left-size/2,pose.top-baseline,width,height);
  ctx.restore();
}
export function makeLightScratch(){
  const canvas=document.createElement('canvas');
  canvas.width=968;canvas.height=768;
  return canvas.getContext('2d');
}
const normalBounds=[-128,-228,128,28];
export function paintLight(ctx,scratch,rig,art,sample,x,y,height,options={}){
  ctx.save();ctx.translate(x,y);
  if(options.twist)ctx.rotate(options.twist);
  ctx.scale(height/size,height/size);ctx.globalAlpha*=options.alpha??1;
  if(sample.amount>0&&sample.amount<1){
    const a=rig.bounds.get(sample.first)??normalBounds,b=rig.bounds.get(sample.second)??normalBounds;
    const left=Math.min(a[0],b[0])-1,top=Math.min(a[1],b[1])-1;
    const width=Math.max(a[2],b[2])+1-left,height=Math.max(a[3],b[3])+1-top;
    const sx=484+left,sy=484+top;
    scratch.clearRect(sx,sy,width,height);
    scratch.save();scratch.translate(484,484);scratch.globalCompositeOperation='lighter';
    paintCell(scratch,rig,art,sample.first,1-sample.amount);
    paintCell(scratch,rig,art,sample.second,sample.amount);
    scratch.restore();
    ctx.drawImage(scratch.canvas,sx,sy,width,height,left,top,width,height);
  }else paintCell(ctx,rig,art,sample.amount>=1?sample.second:sample.first);
  ctx.restore();
}
