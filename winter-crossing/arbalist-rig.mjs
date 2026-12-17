import {loadImage} from './terrain.mjs?v=9';
import {castTiming} from './combat.mjs?v=7';

const RAD=Math.PI/180;
export const arbalistHeight=200, arbalistScale=arbalistHeight/256;
const SIZE=arbalistScale;
const sideStride=.72,axialStride=.70;
const stanceEnd=.55;
const runStance=.39,runCycle=.60;
export const arbalistRunSpeed=286;
export const arbalistCrouchSpeed=54,arbalistGuardSpeed=46;
const clamp=(x,min=0,max=1)=>Math.max(min,Math.min(max,x));
const ease=x=>{x=clamp(x);return x*x*(3-2*x);};
const mix=(start,end,weight)=>start+(end-start)*weight;
const wrap=x=>((x%1)+1)%1;
const angleDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const origin='./assets/arbalist-rig/';
export const headings=[[0,1],[1,0],[0,-1],[-1,0]];
export const defaultMotion=Object.freeze({stride:132,lift:8,bob:.5,settle:110,recoil:1});
export const motionKey='winter-crossing.arbalist-motion.v1';
const bounds={stride:[108,158],lift:[4,18],bob:[0,4],settle:[65,180],recoil:[.45,1.2]};
export const arbalistWalkSpeed=(heading,config=defaultMotion)=>config.stride*SIZE*(heading%2?sideStride:axialStride);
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
    const response=await fetch(new URL(origin+path+(path==='pose-keys.json'?'?v=2':'?v=3'),import.meta.url));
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
    return {parent:ids.get(b.parent)??-1,part:b.part,rect,w,h:b.height,x:-w*b.pivotUV[0],y:-b.height*b.pivotUV[1]};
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
  local.carry[1]-=5.2;
  local.carry[ids.get('nearArm')*3+2]+=.41;
  local.carry[ids.get('nearSleeve')*3+2]+=.07;
  const boots=[ids.get('nearBoot'),ids.get('farBoot')];
  const boot=bones[boots[0]];
  const ankleDepth=boot.y+boot.h*.70, soleDepth=boot.h*.29;
  const rig={atlas,bones,ids,local,sockets,upperArm,sleeve,boots,ankleDepth,soleDepth,pants:bind.parts.thigh.rect,
    palm:bind.parts.supportArm.rect,
    order:bind.drawOrder.map(id=>ids.get(id)),axial};
  const releaseVisual=createRigVisual(rig);
  releaseVisual.pose.set(local.release);
  compose(rig,releaseVisual);
  rig.releaseMuzzle=rigPoint(rig,releaseVisual,'muzzle');
  return rig;
}

export function createRigVisual(rig){
  const pose=rig.local.carry.slice();
  return {pose,world:pose.slice(),origin:pose.slice(),target:pose.slice(),stridePhase:0,walkWeight:0,runWeight:0,crouchWeight:0,guardWeight:0,
    strideWidth:1,lastX:NaN,lastY:NaN,lastTime:NaN,aiming:false,mode:'ready',heading:1,axis:[],
    axisAngles:new Float32Array(8), feet:new Float32Array(6), cloth:new Float32Array(2),
    referencePose:new Float32Array(9), axialReference:new Float32Array(10), skirt:0, axialWalk:0,axialMotion:{},
    castReach:0,bashTurn:0,crowdOffset:(nextCrowdOffset++%4)/4};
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
function supportHand(rig,{world},unfold=0){
  const shoulder=rig.ids.get('farSleeve')*3,arm=rig.ids.get('farArm')*3;
  let [x,y]=point(world,...rig.sockets.foreEnd);
  if(unfold){
    x=mix(x,world[shoulder]+39,unfold);
    y=mix(y,world[shoulder]-22,unfold);
  }
  const [,px,py]=rig.sockets.palm;
  const sx=world[shoulder],sy=world[shoulder+1],dx=x-sx,dy=y-sy,d=Math.hypot(dx,dy)||1;
  const upper=22,lower=Math.hypot(px,py),reach=clamp(d,Math.abs(upper-lower)+.01,upper+lower-.01);
  const along=(upper*upper-lower*lower+reach*reach)/(2*reach);
  const bend=Math.sqrt(Math.max(0,upper*upper-along*along)),ex=(along*dx-bend*dy)/d,ey=(along*dy+bend*dx)/d;
  world[shoulder+2]=Math.atan2(-ex,ey);
  world[arm]=sx+ex;world[arm+1]=sy+ey;
  world[arm+2]=Math.atan2(y-world[arm+1],x-world[arm])-Math.atan2(py,px);
}

function attachLeg(rig,world,thigh,boot,footX,footY,pitch,feet,offset){
  const hip=rig.ids.get(thigh)*3,knee=rig.ids.get(boot)*3;
  const dx=footX-world[hip],dy=footY-world[hip+1],d=Math.hypot(dx,dy)||1;
  const upper=54.5,lower=rig.ankleDepth,reach=clamp(d,5,upper+lower-.01);
  const along=(upper*upper-lower*lower+reach*reach)/(2*reach);
  const bend=Math.sqrt(Math.max(0,upper*upper-along*along));
  const kx=world[hip]+(along*dx+bend*dy)/d,ky=world[hip+1]+(along*dy-bend*dx)/d;
  world[hip+2]=Math.atan2(world[hip]-kx,ky-world[hip+1]);
  world[knee]=kx;world[knee+1]=ky;
  const ankleX=world[hip]+dx*reach/d,ankleY=world[hip+1]+dy*reach/d;
  world[knee+2]=Math.atan2(kx-ankleX,ankleY-ky);
  feet[offset]=ankleX;feet[offset+1]=ankleY;feet[offset+2]=pitch;
}

// Solve again after the weapon has displaced the hips. Keep the ankles
// planted instead of rotating both leg segments through the same angle.
export function braceLegs(rig,v,shift,sink,spread){
  for(let i=0;i<2;i++){
    const thigh=i?'farThigh':'nearThigh',boot=i?'farBoot':'nearBoot';
    const j=rig.ids.get(thigh)*3,k=i*3;
    v.world[j]+=shift;
    v.world[j+1]+=sink;
    attachLeg(rig,v.world,thigh,boot,v.feet[k]+(i?1:-1)*spread,v.feet[k+1],v.feet[k+2],v.feet,k);
  }
}
function footX(phase,stride,stance){
  if(phase<stance)return (stance*.5-phase)*stride;
  const t=(phase-stance)/(1-stance);
  return (-stance*.5+stance*ease(t)-(1-stance)*t*(1-t)*(1-2*t))*stride;
}
// Planted sole, toe release, folded recovery, then a leading heel.
// Skew lift toward release so the knee leads the boot through the pass.
function recoveryLift(t,run){
  const u=t+( .16+.30*run)*t*(1-t);
  return Math.sin(Math.PI*u)**2;
}
const swingPhase=(phase,stance)=>Math.max(0,(phase-stance)/(1-stance));
const footLift=s=>Math.sin(s*Math.PI)**2;
function legs(rig,visual,config,aim,reference,run,stance,crouch,guard){
  const {world,stridePhase,walkWeight,feet}=visual;
  const weight=reference?ease(walkWeight):walkWeight;
  const stride=(visual.fieldStride||mix(config.stride*sideStride*(1-crouch*.31-guard*.27),arbalistRunSpeed*runCycle/SIZE,run))*visual.strideWidth;
  const pelvis=rig.ids.get('pelvis')*3;
  for(let i=0;i<2;i++){
    const phase=wrap(stridePhase+i*.5);
    const thigh=i?'farThigh':'nearThigh',boot=i?'farBoot':'nearBoot';
    const k=rig.ids.get(thigh)*3;
    const [hipX,hipY]=point(world,pelvis,i?2:-2,14.5-(i?2*(1-weight):0));
    world[k]=hipX;world[k+1]=hipY;
    const swing=swingPhase(phase,stance);
    const key=3+i*3;
    const fold=recoveryLift(swing,run);
    const walkLift=reference&&swing?reference[key]*1.26:fold;
    const lift=mix(config.lift*walkLift*(1-crouch*.36-guard*.31),(config.lift+24)*fold,run);
    const restX=i?136+guard*7:113-guard*6,bracedX=i?143:112;
    const advance=reference&&swing?reference[key+2]*stride*.55*(1-run):0;
    const x=mix(restX,121+footX(phase,stride,stance)+advance-fold*(4+run*6),weight);
    const y=(i?223:227)-rig.soleDepth-lift*weight;
    const rolling=Math.sin(swing*Math.PI*2)*footLift(swing);
    const pitch=weight&&swing?mix(reference?reference[key+1]*.46:fold*.39+rolling*.18,fold*.84+rolling*.22,run)*weight:0;
    attachLeg(rig,world,thigh,boot,x+(bracedX-x)*aim,y,pitch,feet,i*3);
  }
}

function walkReference(out,track,phase){
  const frame=phase*track.length,i=Math.floor(frame),t=frame-i;
  const a=track[i],b=track[(i+1)%track.length];
  for(let k=0;k<out.length;k++)out[k]=a[k]+(b[k]-a[k])*t;
  return out;
}

export function sampleArbalist(rig,v,{x,y,now,heading=1,attack=0,aiming=false,sprint=false,crouch=false,guard=false,block=0,action,windup=.30,end=.72,motionReference,field=false,planted=false},config=defaultMotion){
  const dt=Number.isFinite(v.lastTime)?clamp(now-v.lastTime,0,.05):0;
  const dx=x-v.lastX,dy=y-v.lastY;
  const travel=Math.hypot(dx,dy);
  const distance=Number.isFinite(travel)&&travel<45?travel:0;
  const speed=dt>0?distance/dt:0;
  const acting=aiming||action;
  const moving=speed>6&&!acting&&!planted&&block<=0;
  const axial=heading%2===0&&rig.axial;
  const turned=heading!==v.heading;
  // Load the planted knee briefly on direction changes, keeping the gait clock.
  if(turned&&moving&&v.walkWeight>.25)v.turnTime=now;
  const turnAge=(now-(v.turnTime??-1))/.16;
  v.pivot=turnAge>=0&&turnAge<1?Math.sin(turnAge*Math.PI)*v.walkWeight:0;
  v.heading=heading;
  const weight=1-Math.exp(-dt*(field?1080:1450)/config.settle);
  v.walkWeight+=((moving?1:0)-v.walkWeight)*weight;
  v.runWeight+=((moving&&sprint?1:0)-v.runWeight)*weight;
  v.crouchWeight+=((crouch&&!guard&&!acting?1:0)-v.crouchWeight)*weight;
  v.guardWeight+=(((guard||block>0)&&!acting?1:0)-v.guardWeight)*weight;
  if(v.walkWeight<.01){v.walkWeight=0;v.fieldStride=0;}
  if(v.runWeight<.01)v.runWeight=0;
  const run=ease(v.runWeight),stance=mix(field?.485:stanceEnd,runStance,run);
  const duck=ease(v.crouchWeight),brace=ease(v.guardWeight);
  const ready=action?ease(attack/(windup*.63)):0;
  const release=action?ease((attack-windup*.60)/(windup*.40))*(1-ease((attack-windup)/(end-windup))):0;
  const gather=ready*(1-release)*(1-ease((attack-windup)/(end-windup)));
  const bash=action==='bash'?release:0,cast=action==='cast'?release:0;
  const wind=action==='bash'?gather:0,focus=action==='cast'?gather:0;
  v.castReach=cast+focus*.29;
  v.bashTurn=bash*.88-wind*.36;
  if(moving){
    const [ux,uy]=headings[heading],forward=dx*ux+dy*uy;
    v.strideWidth+=(Math.max(.45,Math.abs(forward)/distance)-v.strideWidth)*weight;
    const walkDistance=arbalistWalkSpeed(axial?heading:1,config)*(1-duck*.31-brace*.27);
    const cycleDistance=mix(walkDistance,arbalistRunSpeed*runCycle,run);
    // Field movement has its own speed progression. Cap cadence instead
    // of turning short network corrections or a sprint into frantic steps.
    const cadence=mix(1.39-.26*duck-.22*brace,2.02,run);
    // A support foot moves against real ground speed. Absorb acceleration
    // gradually and limit reach before a knee could hyperextend.
    const length=Math.min(speed/cadence/SIZE,mix(132,183,run));
    v.fieldStride=field?mix(v.fieldStride||length,length,weight):0;
    const advance=field?Math.min(distance/cycleDistance,dt*cadence):distance/cycleDistance;
    v.stridePhase=wrap(v.stridePhase+advance*(forward<-.1?-1:1));
  }
  v.lastX=x;v.lastY=y;v.lastTime=now;
  v.mode=action||(aiming?(attack<windup?'aim':'recover'):guard||block>0?(moving?'guardWalk':'guard'):
    crouch?(moving?'sneak':'crouch'):v.walkWeight>.14?(run>.5?'run':'walk'):'ready');
  const reference=!aiming&&motionReference?walkReference(v.referencePose,motionReference.human,v.stridePhase):null;
  const body=reference?walkReference(v.axialReference,motionReference.axial,v.stridePhase):null;
  const stagger=clamp(block/.23)*brace;
  const beat=v.stridePhase*Math.PI*2;
  v.cloth[0]=Math.sin(now*2.6-.8)*.10+Math.sin(beat-1.15)*v.walkWeight*(.18+run*.11);
  v.cloth[1]=Math.sin(now*2.6-1.52)*.14+Math.sin(beat-1.85)*v.walkWeight*(.22+run*.15);
  if(axial){
    const motion=v.axialMotion;
    motion.run=run;motion.stance=stance;motion.duck=duck;motion.brace=brace;
    motion.stagger=stagger;motion.wind=wind;motion.bash=bash;motion.focus=focus;motion.cast=cast;
    const aim=aiming?axialAim(attack,windup,end):0;
    const kick=aiming?axialRecoil(attack,windup,end,config.recoil):0;
    sampleAxial(rig,v,config,aim,kick,reference,body,motionReference?.frontOrder);
    v.aiming=aiming;
    return v;
  }
  const {carry,brace:raise,release:fire,recoil}=rig.local;
  if(turned)v.pose.set(carry);
  if(aiming&&!v.aiming)v.origin.set(v.pose);
  v.aiming=aiming;
  let aim=0;
  if(aiming){
    if(attack<windup*.72){
      aim=ease(attack/(windup*.72));blend(v.pose,v.origin,raise,aim);
    }else if(attack<=windup){
      aim=1;blend(v.pose,raise,fire,ease((attack-windup*.72)/(windup*.28)));
    }else{
      const t=attack-windup,tail=Math.max(.12,end-windup);
      if(t<.065){aim=1;blend(v.pose,fire,recoil,ease(t/.065)*config.recoil);}
      else{
        const progress=ease((t-.065)/(tail-.065));
        aim=1-progress;
        blend(v.target,fire,recoil,config.recoil);blend(v.pose,v.target,carry,progress);
      }
    }
  }else{
    v.pose.set(carry);
    const cycle=v.stridePhase*Math.PI*2,w=reference?ease(v.walkWeight):v.walkWeight;
    const transfer=Math.sin(cycle),rise=Math.cos(cycle*2-.65-run*.98);
    const chest=rig.ids.get('chest')*3,head=rig.ids.get('head')*3,tail=rig.ids.get('tail')*3;
    v.pose[0]+=(transfer*1.10+3*run)*w;
    const riseAmount=reference?-reference[0]*(55+config.bob*14):rise*(.85+config.bob);
    v.pose[1]+=mix(3.8+riseAmount,8+rise*(3.7+config.bob),run)*w+Math.sin(now*2.1)*.42*(1-w);
    v.pose[2]+=(transfer*.048+run*.13)*w;
    v.pose[chest]+=Math.sin(cycle-.44)*w*1.2;
    const chestSway=reference ? .072-transfer*.083+reference[1]*3.9 : .075-transfer*.081+rise*.012;
    v.pose[chest+2]+=mix(chestSway,.16-transfer*.083+rise*.018,run)*w;
    const headSway=reference?reference[2]*1.75:Math.sin(cycle-.92)*.075-rise*.011;
    v.pose[head+2]+=mix(headSway,-.12+Math.sin(cycle-.85)*.063,run)*w;
    v.pose[rig.ids.get('nearSleeve')*3+2]+=Math.sin(cycle-.81)*w*.025;
    v.pose[rig.ids.get('nearArm')*3+2]+=Math.sin(cycle-1.32)*w*.014;
    v.pose[tail+2]+=(Math.sin(cycle-.65)*(.033+run*.057)+run*.56)*w+Math.sin(now*1.68)*.041;
    if(body){
      v.pose[chest]+=body[5]*w*19*(1-run);
      v.pose[rig.ids.get('nearSleeve')*3+2]+=body[5]*w*.48*(1-run);
    }
    const sleeve=rig.ids.get('nearSleeve')*3,arm=rig.ids.get('nearArm')*3,weapon=rig.ids.get('weapon')*3;
    if(bash){
      // Bring the support shoulder forward and down through the middle of the sweep.
      const reach=Math.sin(Math.PI*bash),support=rig.ids.get('farSleeve')*3;
      v.pose[support]+=4*reach;v.pose[support+1]+=7*reach;
    }
    v.pose[0]+=duck*3+brace*3+bash*8-wind*4-stagger*6;
    v.pose[1]+=duck*23+brace*9+bash*3+focus*3;
    v.pose[2]+=duck*.18+brace*.055;
    v.pose[chest+2]+=duck*.21+brace*.10+bash*.47-wind*.26+focus*.10-stagger*.24;
    v.pose[head+2]-=duck*.14+brace*.08+bash*.26;
    v.pose[sleeve+2]+=duck*.07-brace*.26-bash*.62+wind*.43+cast*.35;
    v.pose[arm+2]-=brace*.59+bash*.32-wind*.24-cast*.11;
    v.pose[weapon+2]+=brace*.78+bash*2.40-wind*.63+cast*.37;
  }
  compose(rig,v);
  legs(rig,v,config,Math.max(aim,bash*.80+wind*.26),reference,run,stance,duck,brace);
  const near=rig.ids.get('nearThigh')*3,far=rig.ids.get('farThigh')*3,hip=rig.ids.get('pelvis')*3;
  const nearAngle=angleDelta(v.world[hip+2],v.world[near+2]);
  const farAngle=angleDelta(v.world[hip+2],v.world[far+2]);
  v.skirt+=((clamp(Math.min(nearAngle,farAngle)*.72,-.41,.16)*v.walkWeight)-v.skirt)*weight;
  supportHand(rig,v,v.castReach);
  return v;
}

const axialParts=['thigh','boot','thigh','boot','coat','chest','head','arms'];
const axisOrder={south:[0,1,2,3,4,5,6,7],north:[7,0,1,2,3,4,5,6]};
const axisPivots=[[.5,0],[.5,0],[.5,0],[.5,0],[.5,.22],[.5,.84],[.5,.70],[.5,.42]];
const axialWidths=[.86,.84,.94,.89];
function axialRecoil(t,windup,end,strength){
  if(t<=windup)return 0;
  const dt=t-windup;
  return strength*(dt<.065?ease(dt/.065):1-ease((dt-.065)/(.76*(end-windup)-.065)));
}
function axialAim(t,windup,end){
  if(t<windup)return ease(t/(windup*.76));
  return 1-ease((t-windup-.065)/(end-windup-.065));
}
function sampleAxial(rig,v,config,aim,kick,reference,body,frontOrder){
  const north=v.heading===2, view=rig.axial.views[north?'north':'south'];
  const {run,stance,duck,brace,stagger,wind,bash,focus,cast}=v.axialMotion;
  const {axis,axisAngles}=v,weight=body?ease(v.walkWeight):v.walkWeight,phase=v.stridePhase;
  const viewSign=north?-1:1;
  const cycle=phase*2*Math.PI;
  const walkTransfer=body?clamp(body[0]*24*viewSign,-1,1):Math.cos(cycle-.20*2*Math.PI);
  const transfer=mix(walkTransfer,Math.cos(cycle-1.12),run)*weight;
  const drift=transfer*mix(body?3.75:2.25,3.3,run)*(1-brace*.36);
  const rise=reference?-reference[0]*(65+config.bob*15):(.9+config.bob)*Math.cos((phase-.09)*4*Math.PI);
  const drop=duck*22+brace*8+focus*3;
  const bodyY=mix(1+rise,3+(3.6+config.bob)*Math.cos(cycle*2-1.63),run)*weight+(north?2:-2)*kick;
  const lean=run*weight*viewSign;
  v.axialWalk=transfer*(1+run*.28);
  for(let leg=0;leg<2;leg++){
    const front=north?1-leg:leg,source=body?frontOrder[front]:leg;
    const p=wrap(phase+source*.5),swing=swingPhase(p,stance),foot=3+source*3;
    const lift=recoveryLift(swing,run);
    const flight=mix(reference&&swing?reference[foot]*1.15:lift,lift,run);
    const stride=config.stride*mix((body ? .42 : .36)*(1-duck*.37-brace*.31),.70,run)*v.strideWidth;
    const reach=reference&&swing?reference[foot+2]*stride*.60*(1-run):0;
    const projected=(viewSign*(footX(p,stride,stance)+reach)-flight*mix(config.lift*(body ? .52 : .45)*(1-duck*.3-brace*.25),config.lift+3,run))*weight;
    const step=projected>0?8*Math.tanh(projected/8):18*Math.tanh(projected/18);
    const side=body?clamp(body[6+front*2]*40,-1.9,1.9)*viewSign*weight*(1-run):0;
    const center=128+(leg?1:-1)*(10.5+3*brace+duck-flight*weight*2.1)+drift*.45+side;
    const i=leg*8;
    const knee=body?clamp(body[7+front*2]*3.6,-.085,.085)*viewSign*weight*(1-run):0;
    const thighTilt=((leg?-.014:.014)+flight*(leg?-.075:.075))*weight-transfer*.029+knee+(leg?-.07:.07)*duck;
    axisAngles[leg*2]=thighTilt;
    axisAngles[leg*2+1]=thighTilt*.38+(leg?-.035:.035)*flight*weight*(1+run);
    axis[i]=center-10.5;axis[i+1]=135+step*mix(.83,.66,run)+bodyY*.75+duck*12;axis[i+2]=21;axis[i+3]=55;
    axis[i+4]=center-9.5-Math.sin(thighTilt)*42;axis[i+5]=182+step+(leg?-1:1)*(bash*5+brace*2);axis[i+6]=19;axis[i+7]=44;
  }
  for(let i=4;i<8;i++){
    const [x,y,w,h]=view.layout[i-4],j=4*i;
    const fitted=w*axialWidths[i-4];
    axis[j]=x+(w-fitted)*.5+drift;axis[j+1]=y+bodyY+drop;axis[j+2]=fitted;axis[j+3]=h;
  }
  axisAngles[4]=transfer*.056;
  axisAngles[5]=-transfer*.065;
  axisAngles[6]=transfer*.016;
  axisAngles[7]=axisAngles[5]*(1-aim*.86);
  axis[16]+=drift*.25;axis[24]-=drift*.32;
  // Pitch into the run in depth, without resizing any of the armor pieces.
  axis[21]+=lean*3;axis[25]+=lean*7;
  const carry=1-aim;
  const tuck=(north ? .16 : .13)*carry;
  axis[28]+=axis[30]*tuck*.5-(north?0:3)*carry;
  axis[29]+=(north?0:14)*carry-(north?19:17)*aim-kick*(north?-5:4);
  axis[30]*=1-tuck;
  axis[29]+=lean*3;
  if(body){
    const authored=weight*viewSign*(1-run);
    const chest=clamp(body[2]*104,-2.4,2.4)*authored;
    const head=clamp(body[4]*67,-1.9,1.9)*authored;
    const shoulder=clamp(body[5]*27,-2.5,2.5)*authored;
    axis[20]+=chest;axis[24]+=chest+head;axis[28]+=chest+shoulder;
    axisAngles[4]=mix(-body[1]*1.45*viewSign*weight,axisAngles[4],run);
    axisAngles[5]=mix(-body[3]*1.47*viewSign*weight,axisAngles[5],run);
    axisAngles[6]=mix(body[4]*.92*viewSign*weight,axisAngles[6],run);
    axisAngles[7]=mix(-body[3]*.7791*viewSign*weight,axisAngles[7],run);
  }
  axis[21]+=viewSign*(duck*4+bash*5-stagger*4);
  axis[25]+=viewSign*(duck*7+bash*5-stagger*5);
  axis[20]+=viewSign*(bash*4-wind*3);
  axis[24]+=viewSign*(bash*4-wind*2);
  axis[28]+=viewSign*(bash*10-wind*8)-stagger*3;
  axis[29]+=viewSign*(bash*14-wind*9-stagger*6)-brace*22-cast*7-focus*8+duck*2;
  axisAngles[4]+=viewSign*(bash*.13-wind*.10);
  axisAngles[5]+=viewSign*(bash*.24-wind*.18);
  axisAngles[6]+=viewSign*(bash*.14-wind*.10);
  axisAngles[7]+=viewSign*(brace*.36+v.bashTurn)+focus*.11-cast*.10;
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
  return [(x+w*(.5+(view.muzzle[0]-.5)*axialWidths[3])-128)*SIZE,(y-(heading===2?19:17)+h*view.muzzle[1]-228)*SIZE];
}

function paintAxialUpperArms(ctx,rig,v,x,y,north){
  const shoulderInset=north ? .16 : .15,elbowInset=north ? .16 : .265;
  const width=north ? 13.5 : 13;
  for(let side=0;side<2;side++){
    if(side===0&&v.castReach>.08)continue;
    const shoulder=side?1-shoulderInset:shoulderInset;
    const elbow=side?1-elbowInset:elbowInset;
    const [shoulderX,shoulderY]=axisPoint(v,5,shoulder,north ? .32 : .46);
    const [elbowX,elbowY]=axisPoint(v,7,elbow,north ? .84 : .09);
    const dx=elbowX-shoulderX,dy=elbowY-shoulderY;
    ctx.save();
    ctx.translate(x+(shoulderX-128)*SIZE,y+(shoulderY-228)*SIZE);
    ctx.rotate(Math.atan2(-dx,dy));
    ctx.drawImage(rig.atlas,...(north?rig.sleeve:rig.upperArm),-width*.5*SIZE,-4*SIZE,width*SIZE,(Math.hypot(dx,dy)+10)*SIZE);
    ctx.restore();
  }
}

function axialCastingArm(v,north){
  const t=v.castReach;
  const [sx,sy]=axisPoint(v,5,north ? .16 : .15,north ? .32 : .46);
  const [ex,ey]=axisPoint(v,7,north ? .16 : .265,north ? .84 : .09);
  const elbowX=ex-t*13,elbowY=ey-t*(north?12:17);
  const handX=elbowX-8-t*11,handY=elbowY+(north?-10:8)-t*15;
  return [sx,sy,elbowX,elbowY,handX,handY];
}

export function castHandOffset(rig,v){
  const [x,y]=rig.axial&&v.heading%2===0?axialCastingArm(v,v.heading===2).slice(4):rigPoint(rig,v,'palm');
  return [(x-128)*SIZE*(v.heading===3?-1:1),(y-228)*SIZE];
}

export function castReleaseOffset(rig,heading){
  rig.castRelease??=[];
  if(!rig.castRelease[heading]){
    const visual=createRigVisual(rig);
    sampleArbalist(rig,visual,{x:0,y:0,now:0,heading,action:'cast',attack:castTiming.windup,...castTiming});
    rig.castRelease[heading]=castHandOffset(rig,visual);
  }
  return rig.castRelease[heading];
}

function paintCastingArm(ctx,rig,v,x,y,north){
  if(v.castReach<=.08)return;
  const [sx,sy,elbowX,elbowY,handX,handY]=axialCastingArm(v,north);
  ctx.save();
  ctx.translate(x+(sx-128)*SIZE,y+(sy-228)*SIZE);
  ctx.rotate(Math.atan2(sx-elbowX,elbowY-sy));
  ctx.drawImage(rig.atlas,...rig.upperArm,-5.5*SIZE,-3*SIZE,11*SIZE,(Math.hypot(elbowX-sx,elbowY-sy)+9)*SIZE);
  ctx.restore();
  ctx.save();
  ctx.translate(x+(elbowX-128)*SIZE,y+(elbowY-228)*SIZE);
  ctx.rotate(Math.atan2(handY-elbowY,handX-elbowX));
  ctx.scale(1,-1);
  ctx.drawImage(rig.atlas,...rig.palm,-2*SIZE,-5.5*SIZE,(Math.hypot(handX-elbowX,handY-elbowY)+4)*SIZE,11*SIZE);
  ctx.restore();
}

function paintRearWaist(ctx,atlas,[sx,sy,sw,sh],x,y,w,h){
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x+w*.32,y+h*.29);
  ctx.lineTo(x+w*.68,y+h*.29);
  ctx.lineTo(x+w*.60,y+h*.79);
  ctx.quadraticCurveTo(x+w*.50,y+h*.85,x+w*.40,y+h*.79);
  ctx.closePath();ctx.clip();
  ctx.drawImage(atlas,sx+sw*.26,sy+sh*.43,sw*.10,sh*.29,x+w*.31,y+h*.28,w*.38,h*.56);
  ctx.restore();
}

// Reuse the painted garment for the belt and swinging panels. A rear
// overlap covers the seat where the two flaps separate during a stride.
function paintCoat(ctx,atlas,rect,x,y,w,h,near,far,rear=false){
  const [sx,sy,sw,sh]=rect;
  const join=Math.floor(sh*.38),hinge=Math.floor(sh*.29);
  const joinY=h*hinge/sh,remaining=h-joinY;
  const panel=(left,right,angle,offset=0)=>{
    const span=right-left,origin=x+w*(left+right)/(2*sw)+offset;
    ctx.save();ctx.translate(origin,y+joinY);ctx.rotate(angle);
    ctx.drawImage(atlas,sx+left,sy+hinge,span,sh-hinge,-w*span/(2*sw),0,w*span/sw,remaining);
    ctx.restore();
  };
  if(rear)paintRearWaist(ctx,atlas,rect,x,y,w,h);
  if(far===undefined)panel(0,sw,near);
  else{
    const overlap=rear?w*.023:0;
    panel(0,Math.ceil(sw*.52),near,overlap);
    panel(Math.floor(sw*.48),sw,far,-overlap);
  }
  ctx.drawImage(atlas,sx,sy,sw,join,x,y,w,h*join/sh);
}

function paintTrouserCuff(ctx,atlas,[sx,sy,sw,sh],width,height){
  // Use the tapered end of the pants over the opening, underneath the thigh.
  ctx.drawImage(atlas,sx,sy+sh*.60,sw,sh*.39,-width*.5,-height*.64,width,height);
}

function paintAxialPart(ctx,rig,v,view,i,x,y,north){
  const j=i*4,a=v.axis,[pu,pv]=axisPivots[i];
  const w=a[j+2]*SIZE,h=a[j+3]*SIZE,left=-w*pu,top=-h*pv;
  const rect=view.parts[axialParts[i]];
  ctx.save();
  ctx.translate(x+(a[j]-128)*SIZE-left,y+(a[j+1]-228)*SIZE-top);
  ctx.rotate(v.axisAngles[i]);
  if(i===4)paintCoat(ctx,rig.axial.atlas,rect,left,top,w,h,v.axialWalk*.105,-v.axialWalk*.10,north);
  else if(i===1||i===3){
    const [sx,sy,sw,sh]=rect,opening=.072;
    paintTrouserCuff(ctx,rig.axial.atlas,view.parts.thigh,w*1.05,16*SIZE);
    ctx.drawImage(rig.axial.atlas,sx,sy+sh*opening,sw,sh*(1-opening),left,top+h*opening,w,h*(1-opening));
  }else{
    if(i===7&&v.castReach>.08){
      // Mask the released gauntlet while keeping the crossbow and gripping hand.
      ctx.beginPath();ctx.rect(left,top,w,h);
      const edge=north?1:0;
      ctx.moveTo(left,top+h*edge);
      ctx.lineTo(left+w*.44,top+h*edge);
      ctx.lineTo(left+w*.46,top+h*(north ? .46 : .52));
      ctx.lineTo(left,top+h*(north ? .61 : .48));
      ctx.closePath();ctx.clip('evenodd');
    }
    ctx.drawImage(rig.axial.atlas,...rect,left,top,w,h);
  }
  ctx.restore();
}

function sideTransform(ctx,m,x,y,angle,mirror){
  const c=Math.cos(angle)*SIZE,s=Math.sin(angle)*SIZE;
  ctx.setTransform(m.a*c*mirror+m.c*s,m.b*c*mirror+m.d*s,m.c*c-m.a*s*mirror,m.d*c-m.b*s*mirror,
    m.a*x+m.c*y+m.e,m.b*x+m.d*y+m.f);
}

export function paintScarf(ctx,atlas,b,cloth){
  const [sx,sy,sw,sh]=b.rect;
  const band=(start,end)=>ctx.drawImage(atlas,sx,sy+sh*start,sw,sh*(end-start),
    b.x,b.y+b.h*start,b.w,b.h*(end-start));
  const fold=(u,f,angle)=>{
    const x=b.x+b.w*u,y=b.y+b.h*f;
    ctx.translate(x,y);ctx.rotate(angle);ctx.translate(-x,-y);
  };
  ctx.save();
  band(0,.42);
  fold(.58,.37,cloth[0]);
  band(.36,.73);
  fold(.30,.68,cloth[1]);
  band(.67,1);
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
    const north=v.heading===2,name=north?'north':'south',view=rig.axial.views[name];
    for(const i of axisOrder[name]){
      if(i===5&&!north)paintAxialUpperArms(ctx,rig,v,x,y,false);
      paintAxialPart(ctx,rig,v,view,i,x,y,north);
      if(i===7){
        if(north)paintAxialUpperArms(ctx,rig,v,x,y,true);
        paintCastingArm(ctx,rig,v,x,y,north);
      }
    }
  }else{
    const m=ctx.getTransform();
    for(const index of rig.order){
      const b=rig.bones[index],i=index*3,w=v.world;
      sideTransform(ctx,m,x+(w[i]-128)*SIZE*mirror,y+(w[i+1]-228)*SIZE,w[i+2],mirror);
      if(b.part==='coat')paintCoat(ctx,rig.atlas,b.rect,b.x-b.w*.04,b.y,b.w*1.08,b.h,v.skirt);
      else if(b.part==='scarf')paintScarf(ctx,rig.atlas,b,v.cloth);
      else if(b.part==='boot'){
        const [sx,sy,sw,sh]=b.rect,k=rig.boots[0]===index?0:3;
        ctx.drawImage(rig.atlas,sx,sy,sw,sh*.74,b.x,b.y,b.w,b.h*.74);
        sideTransform(ctx,m,x+(w[i]-128)*SIZE*mirror,y+(w[i+1]-228)*SIZE,
          w[i+2]+angleDelta(w[i+2],w[b.parent*3+2])*.22,mirror);
        paintTrouserCuff(ctx,rig.atlas,rig.pants,b.w*.66,19);
        sideTransform(ctx,m,x+(v.feet[k]-128)*SIZE*mirror,y+(v.feet[k+1]-228)*SIZE,v.feet[k+2],mirror);
        ctx.drawImage(rig.atlas,sx,sy+sh*.65,sw,sh*.35,-b.w*.285,-b.h*.05,b.w,b.h*.35);
      }else if(b.part==='thigh'){
        const [sx,sy,sw,sh]=b.rect;
        ctx.drawImage(rig.atlas,sx,sy+sh*.07,sw,sh*.93,b.x,b.y+b.h*.07,b.w,b.h*.93);
      }else ctx.drawImage(rig.atlas,...b.rect,b.x,b.y,b.w,b.h);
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
