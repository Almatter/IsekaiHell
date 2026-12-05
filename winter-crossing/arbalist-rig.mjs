import {loadImage} from './terrain.mjs?v=9';

const RAD=Math.PI/180, SIZE=138/256;
const clamp=(x,min=0,max=1)=>Math.max(min,Math.min(max,x));
const ease=x=>{x=clamp(x);return x*x*(3-2*x);};
const wrap=x=>((x%1)+1)%1;
const angleDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const origin='./assets/arbalist-rig/';
export const defaultMotion=Object.freeze({stride:144,lift:15,bob:3,settle:95,recoil:1});
export const motionKey='winter-crossing.arbalist-motion.v1';
const bounds={stride:[118,158],lift:[7,21],bob:[0,6],settle:[65,160],recoil:[.45,1.2]};
export function motionSettings(raw){
  return Object.fromEntries(Object.keys(defaultMotion).map(key=>[key,Number.isFinite(raw?.[key])?clamp(raw[key],...bounds[key]):defaultMotion[key]]));
}
export const fieldRigEnabled=()=>new URLSearchParams(location.search).get('rig')==='1';
export function savedMotion(){
  try{return motionSettings(JSON.parse(localStorage.getItem(motionKey))?.settings);}
  catch{return motionSettings();}
}

let loading;
export function loadArbalist(){
  const json=async path=>{
    const response=await fetch(new URL(origin+path,import.meta.url));
    if(!response.ok)throw Error('Could not load '+path);
    return response.json();
  };
  loading??=Promise.all([json('bind.json'),json('pose-keys.json'),loadImage(origin+'arbalist-east.webp')])
    .then(([bind,poses,atlas])=>compileRig(bind,poses,atlas))
    .catch(error=>{loading=null;throw error;});
  return loading;
}

export function compileRig(bind,authored,atlas){
  if(bind.version!==1||atlas.width!==512||atlas.height!==384)throw Error('Invalid arbalist atlas');
  const ids=new Map(bind.bones.map((b,i)=>[b.id,i]));
  const bones=bind.bones.map(b=>{
    const rect=bind.parts[b.part].rect,w=b.height*rect[2]/rect[3];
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
  const rig={atlas,bones,ids,local,sockets,order:bind.drawOrder.map(id=>ids.get(id))};
  const releaseVisual=createRigVisual(rig);
  releaseVisual.pose.set(local.release);
  compose(rig,releaseVisual);
  rig.releaseMuzzle=rigPoint(rig,releaseVisual,'muzzle');
  return rig;
}

export function createRigVisual(rig){
  const pose=rig.local.ready.slice();
  return {pose,world:pose.slice(),origin:pose.slice(),target:pose.slice(),stridePhase:0,walkWeight:0,
    strideWidth:1,lastX:NaN,lastY:NaN,lastTime:NaN,aiming:false,mode:'ready'};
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
  const stride=config.stride*visual.strideWidth;
  const nx=120+footX(near,stride)*weight,fx=137+footX(far,stride)*weight;
  attachLeg(rig,world,'nearThigh','nearBoot',nx+(113-nx)*aim,224-lift(near)*weight);
  attachLeg(rig,world,'farThigh','farBoot',fx+(145-fx)*aim,221-lift(far)*weight);
}

export function sampleArbalist(rig,v,{x,y,now,attack=0,aiming=false,windup=.30,end=.72},config=defaultMotion){
  const dt=Number.isFinite(v.lastTime)?clamp(now-v.lastTime,0,.05):0;
  const dx=x-v.lastX,dy=y-v.lastY;
  const travel=Math.hypot(dx,dy);
  const distance=Number.isFinite(travel)&&travel<45?travel:0;
  const speed=dt>0?distance/dt:0;
  const moving=speed>6&&!aiming;
  const weight=clamp(dt*1000/config.settle);
  v.walkWeight+=((moving?1:0)-v.walkWeight)*weight;
  if(v.walkWeight<.01)v.walkWeight=0;
  if(moving){
    v.strideWidth+=(Math.max(.22,Math.abs(dx)/distance)-v.strideWidth)*weight;
    v.stridePhase=wrap(v.stridePhase+distance*(dx<-.1?-1:1)/(config.stride*SIZE));
  }
  v.lastX=x;v.lastY=y;v.lastTime=now;
  if(aiming&&!v.aiming)v.origin.set(v.pose);
  v.aiming=aiming;
  const {ready,brace,release,recoil}=rig.local;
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
        blend(v.target,release,recoil,config.recoil);blend(v.pose,v.target,ready,progress);
      }
    }
  }else{
    v.pose.set(ready);
    const bob=(5+(1-Math.cos(v.stridePhase*Math.PI*4))*.5*config.bob)*v.walkWeight;
    v.pose[1]+=bob+Math.sin(now*2.8)*.5*(1-v.walkWeight);
    v.pose[rig.ids.get('tail')*3+2]+=Math.sin(v.stridePhase*Math.PI*4-.7)*.09*v.walkWeight;
  }
  compose(rig,v);
  legs(rig,v,config,aim);
  supportHand(rig,v);
  v.mode=aiming?(attack<windup?'aim':'recover'):v.walkWeight>.14?'walk':'ready';
  return v;
}

export function paintArbalist(ctx,rig,v,x,y,{alpha=1,markers=false}={}){
  const m=ctx.getTransform(),opacity=ctx.globalAlpha;
  ctx.globalAlpha*=alpha;
  for(const index of rig.order){
    const b=rig.bones[index],i=index*3,w=v.world;
    const tx=x+(w[i]-128)*SIZE,ty=y+(w[i+1]-228)*SIZE;
    const c=Math.cos(w[i+2])*SIZE,s=Math.sin(w[i+2])*SIZE;
    ctx.setTransform(m.a*c+m.c*s,m.b*c+m.d*s,m.c*c-m.a*s,m.d*c-m.b*s,
      m.a*tx+m.c*ty+m.e,m.b*tx+m.d*ty+m.f);
    ctx.drawImage(rig.atlas,...b.rect,b.x,b.y,b.w,b.h);
  }
  ctx.setTransform(m);ctx.globalAlpha=opacity;
  if(markers){
    ctx.save();ctx.fillStyle='#ffe4a8';ctx.strokeStyle='#8de9f4';ctx.lineWidth=1;
    ctx.beginPath();ctx.moveTo(x-38,y);ctx.lineTo(x+48,y);ctx.stroke();
    for(const name of ['trigger','foreEnd','muzzle','palm']){
      const [sx,sy]=rigPoint(rig,v,name);
      ctx.fillRect(x+(sx-128)*SIZE-1,y+(sy-228)*SIZE-1,3,3);
    }
    ctx.restore();
  }
}
