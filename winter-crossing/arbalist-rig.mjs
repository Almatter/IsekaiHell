import {loadImage} from './terrain.mjs?v=9';

const RAD=Math.PI/180;
export const arbalistHeight=200, arbalistScale=arbalistHeight/256;
const SIZE=arbalistScale;
const sideStride=.78,axialStride=.70;
const clamp=(x,min=0,max=1)=>Math.max(min,Math.min(max,x));
const ease=x=>{x=clamp(x);return x*x*(3-2*x);};
const wrap=x=>((x%1)+1)%1;
const angleDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const origin='./assets/arbalist-rig/';
export const headings=[[0,1],[1,0],[0,-1],[-1,0]];
export const defaultMotion=Object.freeze({stride:132,lift:8,bob:.5,settle:110,recoil:1});
export const motionKey='winter-crossing.arbalist-motion.v1';
const bounds={stride:[108,158],lift:[4,18],bob:[0,4],settle:[65,180],recoil:[.45,1.2]};
export function motionSettings(raw){
  return Object.fromEntries(Object.keys(defaultMotion).map(key=>[key,Number.isFinite(raw?.[key])?clamp(raw[key],...bounds[key]):defaultMotion[key]]));
}
export function savedMotion(){
  try{return motionSettings(JSON.parse(localStorage.getItem(motionKey))?.settings);}
  catch{return motionSettings();}
}

let loading;
let nextCrowdOffset=0;
export function loadArbalist(){
  const json=async path=>{
    const response=await fetch(new URL(origin+path+(path==='axial.json'?'?v=3':'?v=2'),import.meta.url));
    if(!response.ok)throw Error('Could not load '+path);
    return response.json();
  };
  loading??=Promise.all([json('bind.json'),json('pose-keys.json'),loadImage(origin+'arbalist-east.webp'),
    json('axial.json'),loadImage(origin+'arbalist-axial.webp')])
    .then(([bind,poses,atlas,axial,axialAtlas])=>compileRig(bind,poses,atlas,{views:axial,atlas:axialAtlas}))
    .catch(error=>{loading=null;throw error;});
  return loading;
}

export function compileRig(bind,authored,atlas,axial){
  if(bind.version!==1||atlas.width!==512||atlas.height!==384)throw Error('Invalid arbalist atlas');
  const ids=new Map(bind.bones.map((b,i)=>[b.id,i]));
  const bones=bind.bones.map(b=>{
    const rect=bind.parts[b.part].rect;
    const width=b.part==='thigh'?1.22:b.part==='boot'?1.16:1;
    const w=b.height*rect[2]/rect[3]*width;
    return {parent:ids.get(b.parent)??-1,rect,w,h:b.height,x:-w*b.pivotUV[0],y:-b.height*b.pivotUV[1]};
  });
  const keys={ready:Object.fromEntries(bind.bones.map(b=>[b.id,[...b.anchor,b.degrees]])),...authored.keys};
  const local=Object.fromEntries(Object.entries(keys).map(([key,values])=>{
    const coords=new Float32Array(3*bones.length);
    bind.bones.forEach((b,i)=>{
      const [x,y,a]=values[b.id];
      if(!b.parent){coords.set([x,y,a*RAD],i*3);return;}
      const [px,py,pa]=values[b.parent],c=Math.cos(pa*RAD),s=Math.sin(pa*RAD);
      coords.set([c*(x-px)+s*(y-py),-s*(x-px)+c*(y-py),(a-pa)*RAD],i*3);
    });
    return [key,coords];
  }));
  const sockets=Object.fromEntries(Object.entries(bind.sockets).map(([key,s])=>{
    const index=ids.get(s.bone),b=bones[index];
    return [key,[index*3,b.x+s.uv[0]*b.w,b.y+s.uv[1]*b.h]];
  }));
  const sleeve=bind.parts.sleeve.rect;
  const cuff=Math.round(sleeve[3]*.48);
  const upperArm=[sleeve[0],sleeve[1]+cuff,sleeve[2],sleeve[3]-cuff];
  local.carry=local.ready.slice();
  local.carry[ids.get('nearArm')*3+2]+=.41;
  local.carry[ids.get('nearSleeve')*3+2]+=.07;
  const rig={atlas,bones,ids,local,sockets,upperArm,sleeve,order:bind.drawOrder.map(id=>ids.get(id)),axial};
  const releaseVisual=createRigVisual(rig);
  releaseVisual.pose.set(local.release);
  compose(rig,releaseVisual);
  rig.releaseMuzzle=rigPoint(rig,releaseVisual,'muzzle');
  return rig;
}

export function createRigVisual(rig){
  const pose=rig.local.carry.slice();
  return {pose,world:pose.slice(),origin:pose.slice(),target:pose.slice(),stridePhase:0,walkWeight:0,
    strideWidth:1,lastX:NaN,lastY:NaN,lastTime:NaN,aiming:false,mode:'ready',heading:1,axis:[],
    axisAngles:new Float32Array(8), skirt:0, axialWalk:0,
    crowdOffset:(nextCrowdOffset++%4)/4};
}
function compose(rig,{pose,world}){
  for(let i=0;i<rig.bones.length;i++){
    const j=i*3,p=rig.bones[i].parent*3;
    const x=pose[j],y=pose[j+1],a=pose[j+2];
    if(p<0){world[j]=x;world[j+1]=y;world[j+2]=a;continue;}
    const c=Math.cos(world[p+2]),s=Math.sin(world[p+2]);
    world[j]=world[p]+c*x-s*y;world[j+1]=world[p+1]+s*x+c*y;world[j+2]=world[p+2]+a;
  }
}
function blend(out,a,b,t){
  for(let i=0;i<out.length;i+=3){
    out[i]=a[i]+(b[i]-a[i])*t;out[i+1]=a[i+1]+(b[i+1]-a[i+1])*t;
    out[i+2]=a[i+2]+angleDelta(a[i+2],b[i+2])*t;
  }
}
function point(world,j,x,y){
  const c=Math.cos(world[j+2]),s=Math.sin(world[j+2]);
  return [world[j]+c*x-s*y,world[j+1]+s*x+c*y];
}
export const rigPoint=(rig,visual,key)=>point(visual.world,...rig.sockets[key]);

// Keep the support palm on the stock throughout the interpolated shoulder lift.
function supportHand(rig,{world}){
  const shoulder=rig.ids.get('farSleeve')*3,arm=rig.ids.get('farArm')*3;
  const [x,y]=point(world,...rig.sockets.foreEnd);
  const [,px,py]=rig.sockets.palm;
  const sx=world[shoulder],sy=world[shoulder+1],dx=x-sx,dy=y-sy,d=Math.hypot(dx,dy)||1;
  const upper=22,lower=Math.hypot(px,py),reach=clamp(d,Math.abs(upper-lower)+.01,upper+lower-.01);
  const along=(upper*upper-lower*lower+reach*reach)/(2*reach);
  const bend=Math.sqrt(Math.max(0,upper*upper-along*along)),ex=(along*dx-bend*dy)/d,ey=(along*dy+bend*dx)/d;
  world[shoulder+2]=Math.atan2(-ex,ey);
  world[arm]=sx+ex;world[arm+1]=sy+ey;
  world[arm+2]=Math.atan2(y-world[arm+1],x-world[arm])-Math.atan2(py,px);
}

function attachLeg(rig,world,thigh,boot,footX,footY){
  const hip=rig.ids.get(thigh)*3,knee=rig.ids.get(boot)*3;
  const dx=footX-world[hip],dy=footY-world[hip+1],d=Math.hypot(dx,dy)||1;
  const upper=48,lower=45,reach=clamp(d,5,upper+lower-.01);
  const along=(upper*upper-lower*lower+reach*reach)/(2*reach);
  const bend=Math.sqrt(Math.max(0,upper*upper-along*along));
  const kx=world[hip]+(along*dx+bend*dy)/d,ky=world[hip+1]+(along*dy-bend*dx)/d;
  world[hip+2]=Math.atan2(world[hip]-kx,ky-world[hip+1]);
  world[knee]=kx;world[knee+1]=ky;
  world[knee+2]=Math.atan2(kx-footX,footY-ky);
}
function footX(phase,stride){
  if(phase<.5)return (.25-phase)*stride;
  const t=(phase-.5)*2;
  return (-.25+.5*ease(t)) * stride;
}
function legs(rig,visual,config,aim){
  const {world,stridePhase,walkWeight}=visual;
  const near=wrap(stridePhase),far=wrap(stridePhase+.5);
  const lift=p=>p<.5?0:config.lift*Math.sin((p-.5)*2*Math.PI);
  const weight=walkWeight;
  const stride=config.stride*sideStride*visual.strideWidth;
  const nx=118+(footX(near,stride)-12)*weight,fx=132+(footX(far,stride)-20)*weight;
  attachLeg(rig,world,'nearThigh','nearBoot',nx+(113-nx)*aim,224-lift(near)*weight);
  attachLeg(rig,world,'farThigh','farBoot',fx+(145-fx)*aim,221-lift(far)*weight);
}

export function sampleArbalist(rig,v,{x,y,now,heading=1,attack=0,aiming=false,windup=.30,end=.72},config=defaultMotion){
  const dt=Number.isFinite(v.lastTime)?clamp(now-v.lastTime,0,.05):0;
  const dx=x-v.lastX,dy=y-v.lastY;
  const travel=Math.hypot(dx,dy);
  const distance=Number.isFinite(travel)&&travel<45?travel:0;
  const speed=dt>0?distance/dt:0;
  const moving=speed>6&&!aiming;
  const axial=heading%2===0&&rig.axial;
  const turned=heading!==v.heading;
  v.heading=heading;
  const weight=clamp(dt*1000/config.settle);
  v.walkWeight+=((moving?1:0)-v.walkWeight)*weight;
  if(v.walkWeight<.01)v.walkWeight=0;
  if(moving){
    const [ux,uy]=headings[heading],forward=dx*ux+dy*uy;
    v.strideWidth+=(Math.max(.45,Math.abs(forward)/distance)-v.strideWidth)*weight;
    v.stridePhase=wrap(v.stridePhase+distance*(forward<-.1?-1:1)/(config.stride*SIZE*(axial?axialStride:sideStride)));
  }
  v.lastX=x;v.lastY=y;v.lastTime=now;
  v.mode=aiming?(attack<windup?'aim':'recover'):v.walkWeight>.14?'walk':'ready';
  if(axial){
    sampleAxial(rig,v,config,attack,aiming,windup,end);
    v.aiming=aiming;
    return v;
  }
  const {carry,brace,release,recoil}=rig.local;
  if(turned)v.pose.set(carry);
  if(aiming&&!v.aiming)v.origin.set(v.pose);
  v.aiming=aiming;
  let aim=0;
  if(aiming){
    if(attack<windup*.72){
      aim=ease(attack/(windup*.72));blend(v.pose,v.origin,brace,aim);
    }else if(attack<=windup){
      aim=1;blend(v.pose,brace,release,ease((attack-windup*.72)/(windup*.28)));
    }else{
      const t=attack-windup,tail=Math.max(.12,end-windup);
      if(t<.065){aim=1;blend(v.pose,release,recoil,ease(t/.065)*config.recoil);}
      else{
        const progress=ease((t-.065)/(tail-.065));
        aim=1-progress;
        blend(v.target,release,recoil,config.recoil);blend(v.pose,v.target,carry,progress);
      }
    }
  }else{
    v.pose.set(carry);
    const weightTransfer=Math.sin(v.stridePhase*Math.PI*2)*v.walkWeight;
    const bob=(1.8+(1-Math.cos(v.stridePhase*Math.PI*4))*.5*config.bob)*v.walkWeight;
    v.pose[1]+=bob+Math.sin(now*2.8)*.32*(1-v.walkWeight);
    v.pose[2]+=weightTransfer*.024;
    v.pose[rig.ids.get('chest')*3+2]-=weightTransfer*.030;
    v.pose[rig.ids.get('tail')*3+2]+=Math.sin(v.stridePhase*Math.PI*4-.7)*.055*v.walkWeight+Math.sin(now*3.1)*.019;
  }
  compose(rig,v);
  legs(rig,v,config,aim);
  const near=rig.ids.get('nearThigh')*3,far=rig.ids.get('farThigh')*3,hip=rig.ids.get('pelvis')*3;
  const nearAngle=angleDelta(v.world[hip+2],v.world[near+2]);
  const farAngle=angleDelta(v.world[hip+2],v.world[far+2]);
  v.skirt+=((clamp(Math.min(nearAngle,farAngle)*.72,-.41,.16)*v.walkWeight)-v.skirt)*weight;
  supportHand(rig,v);
  return v;
}

const axialParts=['thigh','boot','thigh','boot','coat','chest','head','arms'];
const axisOrder={south:[0,2,1,3,4,5,6,7],north:[0,2,1,3,7,4,5,6]};
const axisPivots=[[.5,0],[.5,0],[.5,0],[.5,0],[.5,.22],[.5,.84],[.5,.70],[.5,.42]];
function axialRecoil(t,windup,end,strength){
  if(t<=windup)return 0;
  const dt=t-windup;
  return strength*(dt<.065?ease(dt/.065):1-ease((dt-.065)/(.76*(end-windup)-.065)));
}
function axialAim(t,windup,end){
  if(t<windup)return ease(t/(windup*.76));
  return 1-ease((t-windup-.065)/(end-windup-.065));
}
function sampleAxial(rig,v,config,attack,aiming,windup,end){
  const north=v.heading===2, view=rig.axial.views[north?'north':'south'];
  const aim=aiming?axialAim(attack,windup,end):0;
  const kick=aiming?axialRecoil(attack,windup,end,config.recoil):0;
  const {axis,axisAngles}=v,weight=v.walkWeight,phase=v.stridePhase;
  const transfer=Math.cos((phase-.20)*2*Math.PI)*weight;
  const drift=transfer*2.25;
  const bodyY=(1+(.9+config.bob)*Math.cos((phase-.09)*4*Math.PI))*weight+(north?2:-2)*kick;
  v.axialWalk=transfer;
  for(let leg=0;leg<2;leg++){
    const p=wrap(phase+leg*.5);
    const flight=p>=.5?Math.sin((p-.5)*2*Math.PI):0;
    const step=((north?-1:1)*footX(p,config.stride*.31)*v.strideWidth-flight*config.lift*.55)*weight;
    const center=128+(leg?13:-13)+drift*.55;
    const i=leg*8;
    const thighTilt=((leg?-.024:.024)+flight*(leg?-.115:.115))*weight-transfer*.024;
    axisAngles[leg*2]=thighTilt;
    axisAngles[leg*2+1]=thighTilt*.38+(leg?-.035:.035)*flight*weight;
    axis[i]=center-11.5;axis[i+1]=135+step*.83+bodyY*.75;axis[i+2]=23;axis[i+3]=55;
    axis[i+4]=center-12.5-Math.sin(thighTilt)*45;axis[i+5]=182+step;axis[i+6]=25;axis[i+7]=44;
  }
  for(let i=4;i<8;i++){
    const [x,y,w,h]=view.layout[i-4],j=4*i;
    axis[j]=x+drift;axis[j+1]=y+bodyY;axis[j+2]=w;axis[j+3]=h;
  }
  axisAngles[4]=transfer*.056;
  axisAngles[5]=-transfer*.043;
  axisAngles[6]=transfer*.016;
  axisAngles[7]=axisAngles[5]*(1-aim*.86);
  axis[16]+=drift*.25;axis[24]-=drift*.32;
  axis[28]+= (north?4:-3)*(1-aim);
  axis[29]-=(north?19:17)*aim+kick*(north?-5:4);
  axis[30]*=.95+.05*aim;
}
function axisPoint(v,index,u,f){
  const i=index*4,a=v.axis,[pu,pv]=axisPivots[index],angle=v.axisAngles[index];
  const x=(u-pu)*a[i+2],y=(f-pv)*a[i+3];
  const c=Math.cos(angle),s=Math.sin(angle);
  return [a[i]+pu*a[i+2]+x*c-y*s,a[i+1]+pv*a[i+3]+x*s+y*c];
}
function axialMuzzle(rig,v){
  const view=rig.axial.views[v.heading===2?'north':'south'];
  return axisPoint(v,7,...view.muzzle);
}
export function muzzleOffset(rig,v){
  const axial=rig.axial&&v.heading%2===0;
  const [x,y]=axial?axialMuzzle(rig,v):rigPoint(rig,v,'muzzle');
  return [(x-128)*SIZE*(v.heading===3?-1:1),(y-228)*SIZE];
}
export function releaseOffset(rig,heading){
  if(heading%2){
    const [x,y]=rig.releaseMuzzle;
    return [(x-128)*SIZE*(heading===3?-1:1),(y-228)*SIZE];
  }
  const view=rig.axial.views[heading===2?'north':'south'];
  const [x,y,w,h]=view.layout[3];
  return [(x+w*view.muzzle[0]-128)*SIZE,(y-(heading===2?19:17)+h*view.muzzle[1]-228)*SIZE];
}

function paintAxialUpperArms(ctx,rig,v,x,y,north){
  for(let side=0;side<2;side++){
    const [shoulderX,shoulderY]=axisPoint(v,5,side?.90:.10,north?.32:.46);
    const [elbowX,elbowY]=axisPoint(v,7,north?(side?.87:.13):(side?.75:.25),north?.84:.09);
    const dx=elbowX-shoulderX,dy=elbowY-shoulderY;
    ctx.save();
    ctx.translate(x+(shoulderX-128)*SIZE,y+(shoulderY-228)*SIZE);
    ctx.rotate(Math.atan2(-dx,dy));
    ctx.drawImage(rig.atlas,...(north?rig.sleeve:rig.upperArm),-8*SIZE,-4*SIZE,16*SIZE,(Math.hypot(dx,dy)+10)*SIZE);
    ctx.restore();
  }
}

// Reuse one painted garment: the belt stays with the hips, and the
// hanging cloth pivots under it with a small overlap over the seam.
function paintCoat(ctx,atlas,[sx,sy,sw,sh],x,y,w,h,near,far){
  const join=Math.floor(sh*.38),hinge=Math.floor(sh*.29);
  const joinY=h*hinge/sh,remaining=h-joinY;
  const panel=(left,right,angle)=>{
    const span=right-left,origin=x+w*(left+right)/(2*sw);
    ctx.save();ctx.translate(origin,y+joinY);ctx.rotate(angle);
    ctx.drawImage(atlas,sx+left,sy+hinge,span,sh-hinge,-w*span/(2*sw),0,w*span/sw,remaining);
    ctx.restore();
  };
  if(far===undefined)panel(0,sw,near);
  else{
    panel(0,Math.ceil(sw*.52),near);
    panel(Math.floor(sw*.48),sw,far);
  }
  ctx.drawImage(atlas,sx,sy,sw,join,x,y,w,h*join/sh);
}

function paintAxialPart(ctx,rig,v,view,i,x,y){
  const j=i*4,a=v.axis,[pu,pv]=axisPivots[i];
  const w=a[j+2]*SIZE,h=a[j+3]*SIZE,left=-w*pu,top=-h*pv;
  const rect=view.parts[axialParts[i]];
  ctx.save();
  ctx.translate(x+(a[j]-128)*SIZE-left,y+(a[j+1]-228)*SIZE-top);
  ctx.rotate(v.axisAngles[i]);
  if(i===4)paintCoat(ctx,rig.axial.atlas,rect,left,top,w,h,v.axialWalk*.105,-v.axialWalk*.10);
  else ctx.drawImage(rig.axial.atlas,...rect,left,top,w,h);
  ctx.restore();
}

export function paintArbalist(ctx,rig,v,x,y,{alpha=1,markers=false}={}){
  const opacity=ctx.globalAlpha;
  const oldFill=ctx.fillStyle;
  ctx.fillStyle='#0a1929';ctx.globalAlpha*=.24*alpha;
  ctx.beginPath();ctx.ellipse(x,y-1,19,5,0,0,2*Math.PI);ctx.fill();
  ctx.fillStyle=oldFill;ctx.globalAlpha=opacity;
  ctx.globalAlpha*=alpha;
  const axial=rig.axial&&v.heading%2===0,mirror=v.heading===3?-1:1;
  if(axial){
    const name=v.heading===2?'north':'south',view=rig.axial.views[name];
    for(const i of axisOrder[name]){
      if(i===7)paintAxialUpperArms(ctx,rig,v,x,y,name==='north');
      paintAxialPart(ctx,rig,v,view,i,x,y);
    }
  }else{
    const m=ctx.getTransform();
    for(const index of rig.order){
      const b=rig.bones[index],i=index*3,w=v.world;
      const tx=x+(w[i]-128)*SIZE*mirror,ty=y+(w[i+1]-228)*SIZE;
      const c=Math.cos(w[i+2])*SIZE,s=Math.sin(w[i+2])*SIZE;
      ctx.setTransform(m.a*c*mirror+m.c*s,m.b*c*mirror+m.d*s,m.c*c-m.a*s*mirror,m.d*c-m.b*s*mirror,
        m.a*tx+m.c*ty+m.e,m.b*tx+m.d*ty+m.f);
      if(index===rig.ids.get('pelvis'))paintCoat(ctx,rig.atlas,b.rect,b.x,b.y,b.w,b.h,v.skirt);
      else ctx.drawImage(rig.atlas,...b.rect,b.x,b.y,b.w,b.h);
    }
    ctx.setTransform(m);
  }
  ctx.globalAlpha=opacity;
  if(markers){
    ctx.save();ctx.fillStyle='#ffe4a8';ctx.strokeStyle='#8de9f4';ctx.lineWidth=1;
    ctx.beginPath();ctx.moveTo(x-38,y);ctx.lineTo(x+48,y);ctx.stroke();
    if(axial){
      const [sx,sy]=muzzleOffset(rig,v);
      ctx.fillRect(x+sx-1,y+sy-1,3,3);
    }else for(const name of ['trigger','foreEnd','muzzle','palm']){
      const [sx,sy]=rigPoint(rig,v,name);
      ctx.fillRect(x+(sx-128)*SIZE*mirror-1,y+(sy-228)*SIZE-1,3,3);
    }
    ctx.restore();
  }
}

export function paintArbalistCrowd(ctx,rig,v,x,y,now,{alpha=1}={}){
  // Low mode keeps one small reusable canvas per visible companion and
  // staggers pose updates. The companion's world position still moves every frame.
  const width=170,height=202,left=85,above=158,scale=.72;
  const frame=Math.floor(now*16+v.crowdOffset);
  if(!v.crowd){
    const canvas=document.createElement('canvas');
    canvas.width=Math.ceil(width*scale);canvas.height=Math.ceil(height*scale);
    v.crowd={canvas,ctx:canvas.getContext('2d'),frame:-1};
  }
  const layer=v.crowd;
  if(frame!==layer.frame||v.heading!==layer.heading||v.mode!==layer.mode){
    const painter=layer.ctx;
    painter.resetTransform();painter.clearRect(0,0,layer.canvas.width,layer.canvas.height);
    painter.setTransform(scale,0,0,scale,0,0);
    paintArbalist(painter,rig,v,left,above);
    layer.frame=frame;layer.heading=v.heading;layer.mode=v.mode;
  }
  const opacity=ctx.globalAlpha;
  ctx.globalAlpha*=alpha;ctx.drawImage(layer.canvas,x-left,y-above,width,height);
  ctx.globalAlpha=opacity;
}
